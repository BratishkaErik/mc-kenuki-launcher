use std::fs;
use std::path::Path;

/// Seed safe Minecraft client defaults (`options.txt` and `servers.dat`) without
/// clobbering existing player preferences.
pub fn ensure_first_run_defaults(
    game_dir: &Path,
    launcher_locale: &str,
    server_name: &str,
    server_host: &str,
    server_port: u16,
) -> Result<(), String> {
    fs::create_dir_all(game_dir).map_err(|e| e.to_string())?;
    ensure_options_txt(&game_dir.join("options.txt"), launcher_locale)?;
    let server_ip = if server_port == 25565 {
        server_host.to_string()
    } else {
        format!("{server_host}:{server_port}")
    };
    ensure_servers_dat(&game_dir.join("servers.dat"), server_name, &server_ip)?;
    Ok(())
}

fn ensure_options_txt(path: &Path, launcher_locale: &str) -> Result<(), String> {
    let mc_lang = if launcher_locale == "ru" {
        "ru_ru"
    } else {
        "en_us"
    };

    if !path.exists() {
        let initial = format!(
            "lang:{mc_lang}\nonboardAccessibility:false\nskipMultiplayerWarning:true\n"
        );
        return fs::write(path, initial).map_err(|e| e.to_string());
    }

    let existing = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let has_onboard = existing
        .lines()
        .any(|l| l.starts_with("onboardAccessibility:"));
    let has_skip_warn = existing
        .lines()
        .any(|l| l.starts_with("skipMultiplayerWarning:"));

    if has_onboard && has_skip_warn {
        return Ok(());
    }

    let mut updated = existing;
    if !updated.is_empty() && !updated.ends_with('\n') {
        updated.push('\n');
    }
    if !has_onboard {
        updated.push_str("onboardAccessibility:false\n");
    }
    if !has_skip_warn {
        updated.push_str("skipMultiplayerWarning:true\n");
    }

    fs::write(path, updated).map_err(|e| e.to_string())
}

fn ensure_servers_dat(path: &Path, server_name: &str, server_ip: &str) -> Result<(), String> {
    if server_ip.trim().is_empty() {
        return Ok(());
    }
    let display_name = if server_name.trim().is_empty() {
        server_ip
    } else {
        server_name
    };
    let bytes = encode_default_servers_dat(display_name, server_ip);
    fs::write(path, bytes).map_err(|e| e.to_string())
}

/// Encode an uncompressed big-endian NBT `servers.dat` containing one server
/// entry with `acceptTextures = 1`.
fn encode_default_servers_dat(name: &str, ip: &str) -> Vec<u8> {
    const TAG_END: u8 = 0x00;
    const TAG_BYTE: u8 = 0x01;
    const TAG_STRING: u8 = 0x08;
    const TAG_LIST: u8 = 0x09;
    const TAG_COMPOUND: u8 = 0x0A;

    fn write_nbt_string(buf: &mut Vec<u8>, s: &str) {
        let bytes = s.as_bytes();
        let len = u16::try_from(bytes.len()).expect("NBT string too long");
        buf.extend_from_slice(&len.to_be_bytes());
        buf.extend_from_slice(bytes);
    }

    let mut buf = Vec::with_capacity(96);
    // Root TAG_Compound("")
    buf.push(TAG_COMPOUND);
    write_nbt_string(&mut buf, "");

    // TAG_List("servers") of TAG_Compound, length 1
    buf.push(TAG_LIST);
    write_nbt_string(&mut buf, "servers");
    buf.push(TAG_COMPOUND);
    buf.extend_from_slice(&1i32.to_be_bytes());

    // Entry 0 fields
    buf.push(TAG_STRING);
    write_nbt_string(&mut buf, "name");
    write_nbt_string(&mut buf, name);

    buf.push(TAG_STRING);
    write_nbt_string(&mut buf, "ip");
    write_nbt_string(&mut buf, ip);

    buf.push(TAG_BYTE);
    write_nbt_string(&mut buf, "acceptTextures");
    buf.push(1u8);

    // End Entry 0 + End Root
    buf.push(TAG_END);
    buf.push(TAG_END);

    buf
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_initial_options_and_servers_dat() {
        let dir = std::env::temp_dir().join(format!("kenuki_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);

        ensure_first_run_defaults(&dir, "ru", "RLCraft", "rlcraft.example.com", 25565).unwrap();

        let opts = fs::read_to_string(dir.join("options.txt")).unwrap();
        assert!(opts.contains("lang:ru_ru"));
        assert!(opts.contains("onboardAccessibility:false"));
        assert!(opts.contains("skipMultiplayerWarning:true"));

        let dat = fs::read(dir.join("servers.dat")).unwrap();
        assert_eq!(dat[0], 0x0A); // root TAG_Compound
        assert_eq!(&dat[dat.len() - 2..], &[0x00, 0x00]); // double TAG_End
        assert!(dat.windows(b"RLCraft".len()).any(|w| w == b"RLCraft"));
        assert!(dat.windows(b"rlcraft.example.com".len()).any(|w| w == b"rlcraft.example.com"));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn preserves_existing_lang_and_overwrites_servers_dat() {
        let dir = std::env::temp_dir().join(format!("kenuki_test_keep_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        fs::write(dir.join("options.txt"), "lang:en_us\nfov:90\n").unwrap();
        fs::write(dir.join("servers.dat"), b"custom").unwrap();

        ensure_first_run_defaults(&dir, "ru", "Example Pack", "play.example.com", 25565).unwrap();

        let opts = fs::read_to_string(dir.join("options.txt")).unwrap();
        assert!(opts.contains("lang:en_us"));
        assert!(!opts.contains("lang:ru_ru"));
        assert!(opts.contains("fov:90"));
        assert!(opts.contains("onboardAccessibility:false"));
        assert!(opts.contains("skipMultiplayerWarning:true"));

        let dat = fs::read(dir.join("servers.dat")).unwrap();
        assert_ne!(dat, b"custom");
        assert_eq!(dat[0], 0x0A); // root TAG_Compound
        assert!(dat.windows(b"Example Pack".len()).any(|w| w == b"Example Pack"));
        assert!(dat.windows(b"play.example.com".len()).any(|w| w == b"play.example.com"));

        let _ = fs::remove_dir_all(&dir);
    }
}
