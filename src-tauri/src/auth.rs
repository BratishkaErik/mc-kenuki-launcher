use crate::models::{
    load_config, save_config, LauncherSession, API_BASE_URL, KEYCLOAK_CLIENT_ID, KEYCLOAK_ISSUER,
};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use rand::RngCore;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;
use tiny_http::{Response, Server};
use url::Url;

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
}

fn random_urlsafe(len: usize) -> String {
    let mut bytes = vec![0u8; len];
    rand::thread_rng().fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}

pub async fn login_with_sso(app: &AppHandle) -> Result<LauncherSession, String> {
    let code_verifier = random_urlsafe(48);
    let challenge_hash = Sha256::digest(code_verifier.as_bytes());
    let code_challenge = URL_SAFE_NO_PAD.encode(challenge_hash);
    let state = random_urlsafe(24);

    let server = Server::http("127.0.0.1:0").map_err(|e| format!("Loopback server error: {e}"))?;
    let port = server
        .server_addr()
        .to_ip()
        .ok_or_else(|| "Missing loopback address".to_string())?
        .port();
    let redirect_uri = format!("http://127.0.0.1:{port}/callback");

    let mut auth_url = Url::parse(&format!("{KEYCLOAK_ISSUER}/protocol/openid-connect/auth"))
        .map_err(|e| e.to_string())?;
    auth_url
        .query_pairs_mut()
        .append_pair("client_id", KEYCLOAK_CLIENT_ID)
        .append_pair("response_type", "code")
        .append_pair("scope", "openid profile email")
        .append_pair("redirect_uri", &redirect_uri)
        .append_pair("state", &state)
        .append_pair("code_challenge", &code_challenge)
        .append_pair("code_challenge_method", "S256");

    app.opener()
        .open_url(auth_url.as_str(), None::<&str>)
        .map_err(|e| format!("Failed to open browser: {e}"))?;

    let code = tokio::task::spawn_blocking(move || -> Result<String, String> {
        let request = server
            .recv()
            .map_err(|e| format!("Failed to receive OAuth callback: {e}"))?;
        let full_url = format!("http://127.0.0.1:{port}{}", request.url());
        let parsed = Url::parse(&full_url).map_err(|e| e.to_string())?;

        let mut recv_code: Option<String> = None;
        let mut recv_state: Option<String> = None;
        let mut recv_error: Option<String> = None;

        for (k, v) in parsed.query_pairs() {
            match k.as_ref() {
                "code" => recv_code = Some(v.into_owned()),
                "state" => recv_state = Some(v.into_owned()),
                "error" => recv_error = Some(v.into_owned()),
                _ => {}
            }
        }

        let html = if recv_error.is_some() || recv_code.is_none() {
            "<html><body style='background:#090b10;color:#fca5a5;font-family:sans-serif;padding:40px'><h2>Ошибка авторизации</h2><p>Закройте вкладку и повторите вход в лаунчере.</p></body></html>"
        } else {
            "<html><body style='background:#090b10;color:#6ee7b7;font-family:sans-serif;padding:40px'><h2>Вход выполнен</h2><p>Можно закрыть эту вкладку и вернуться в KenukiMC Launcher.</p></body></html>"
        };
        let header = tiny_http::Header::from_bytes("Content-Type", "text/html; charset=utf-8").unwrap();
        let _ = request.respond(Response::from_string(html).with_header(header));

        if let Some(err) = recv_error {
            return Err(format!("Keycloak error: {err}"));
        }
        if recv_state.as_deref() != Some(state.as_str()) {
            return Err("OAuth state mismatch".to_string());
        }
        recv_code.ok_or_else(|| "Missing authorization code".to_string())
    })
    .await
    .map_err(|e| e.to_string())??;

    let client = reqwest::Client::new();
    let token_resp: TokenResponse = client
        .post(format!("{KEYCLOAK_ISSUER}/protocol/openid-connect/token"))
        .form(&[
            ("grant_type", "authorization_code"),
            ("client_id", KEYCLOAK_CLIENT_ID),
            ("code", code.as_str()),
            ("redirect_uri", redirect_uri.as_str()),
            ("code_verifier", code_verifier.as_str()),
        ])
        .send()
        .await
        .map_err(|e| format!("Token exchange failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Keycloak rejected token exchange: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Invalid token JSON: {e}"))?;

    let session: LauncherSession = client
        .post(format!("{API_BASE_URL}/launcher/session"))
        .bearer_auth(&token_resp.access_token)
        .send()
        .await
        .map_err(|e| format!("Backend session request failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("Backend rejected session: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Invalid session JSON: {e}"))?;

    let mut cfg = load_config();
    cfg.session = Some(session.clone());
    save_config(&cfg)?;

    Ok(session)
}
