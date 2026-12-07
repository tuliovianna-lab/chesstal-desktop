//! App backend: receives the image from the page, runs chesstal and returns the 64 squares.

mod scan;

use std::sync::Arc;

use chesstal::PieceRecognizer;
use tauri::Manager;

/// Shared state: the recognizer is loaded once and reused.
pub struct AppState {
    recognizer: Arc<PieceRecognizer>,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let recognizer = PieceRecognizer::new().map_err(|e| e.to_string())?;
            app.manage(AppState { recognizer: Arc::new(recognizer) });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![scan::scan_bytes])
        .run(tauri::generate_context!())
        .expect("error while starting the application");
}
