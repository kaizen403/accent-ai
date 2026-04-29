use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
async fn save_audio_to_file(
    app: tauri::AppHandle,
    bytes: Vec<u8>,
    filename: String,
) -> Result<String, String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("failed to resolve app local data dir: {}", e))?;
    let dir: PathBuf = base.join("history");
    fs::create_dir_all(&dir).map_err(|e| format!("mkdir failed: {}", e))?;

    let safe: String = filename
        .chars()
        .filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.'))
        .collect();
    if safe.is_empty() {
        return Err("invalid filename".into());
    }
    let path = dir.join(&safe);
    fs::write(&path, &bytes).map_err(|e| format!("write failed: {}", e))?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
async fn read_audio_from_file(
    app: tauri::AppHandle,
    filename: String,
) -> Result<Vec<u8>, String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("failed to resolve app local data dir: {}", e))?;
    let dir: std::path::PathBuf = base.join("history");
    let safe: String = filename
        .chars()
        .filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.'))
        .collect();
    if safe.is_empty() {
        return Err("invalid filename".into());
    }
    let path = dir.join(&safe);
    fs::read(&path).map_err(|e| format!("read failed: {}", e))
}

#[tauri::command]
async fn delete_audio_file(
    app: tauri::AppHandle,
    filename: String,
) -> Result<(), String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("failed to resolve app local data dir: {}", e))?;
    let safe: String = filename
        .chars()
        .filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.'))
        .collect();
    if safe.is_empty() {
        return Err("invalid filename".into());
    }
    let path = base.join("history").join(&safe);
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("delete failed: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
async fn save_audio_to_path(
    bytes: Vec<u8>,
    path: String,
) -> Result<(), String> {
    let p = std::path::PathBuf::from(&path);
    // Ensure parent dir exists
    if let Some(parent) = p.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("mkdir parent failed: {}", e))?;
    }
    std::fs::write(&p, &bytes).map_err(|e| format!("write failed: {}", e))?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            save_audio_to_file,
            read_audio_from_file,
            delete_audio_file,
            save_audio_to_path
        ]);

    #[cfg(target_os = "linux")]
    let builder = builder.on_window_event(|_window, _event| {});

    builder
        .setup(|app| {
            // On Linux (WebKitGTK), microphone permission requests are denied by
            // default. Auto-grant media device access for our own window so
            // getUserMedia() works inside the Tauri webview.
            #[cfg(target_os = "linux")]
            {
                use tauri::Manager;
                if let Some(window) = app.get_webview_window("main") {
                    window.with_webview(|webview| {
                        use webkit2gtk::gio::prelude::Cast;
                        use webkit2gtk::{
                            PermissionRequestExt, SettingsExt, UserMediaPermissionRequest,
                            WebViewExt,
                        };
                        let wv = webview.inner();
                        wv.connect_permission_request(|_wv, request| {
                            if request
                                .downcast_ref::<UserMediaPermissionRequest>()
                                .is_some()
                            {
                                request.allow();
                                return true;
                            }
                            false
                        });
                        if let Some(settings) = WebViewExt::settings(&wv) {
                            settings.set_enable_media_stream(true);
                            settings.set_enable_mediasource(true);
                            settings.set_enable_webaudio(true);
                            settings.set_media_playback_requires_user_gesture(false);
                        }
                    })
                    .ok();
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
