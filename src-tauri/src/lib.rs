//! Backend do app: recebe a imagem da tela, roda o chesstal e devolve as 64 casas.

mod scan;

use std::sync::Arc;

use chesstal::PieceRecognizer;
use tauri::Manager;

/// Estado compartilhado: o reconhecedor é carregado uma vez e reaproveitado.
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
        .expect("erro ao iniciar o aplicativo");
}
