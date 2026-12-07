//! Comandos chamados pela tela (via `invoke`) para escanear uma imagem.

use std::sync::Arc;
use std::time::Instant;

use chesstal::{Image, Level, PieceRecognizer, slice_board};
use serde::Serialize;
use tauri::ipc::{InvokeBody, Request};

use crate::AppState;

/// O que a tela recebe depois de um escaneamento.
#[derive(Serialize)]
pub struct ScanResult {
    /// As 64 casas de a8 a h1, como letra FEN (`"K"`, `"p"`...) ou `null` se vazia.
    squares: Vec<Option<String>>,
    /// As 9 linhas verticais da grade, como fração da largura (0..1).
    xs: Vec<f64>,
    /// As 9 linhas horizontais da grade, como fração da altura (0..1).
    ys: Vec<f64>,
    /// `"gradient"` (tabuleiro recortado) ou `"scene"` (achado dentro de um print).
    level: &'static str,
    /// Score de alternância claro/escuro da grade (quanto maior, mais confiável).
    score: f64,
    /// Tempo total, em milissegundos.
    ms: u128,
}

/// Escaneia a imagem enviada em bytes (arquivo escolhido, colado ou arrastado).
///
/// A tela manda os bytes crus (`Uint8Array`), sem converter para JSON, o que é bem mais rápido.
#[tauri::command]
pub async fn scan_bytes(request: Request<'_>, state: tauri::State<'_, AppState>) -> Result<ScanResult, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("esperava os bytes da imagem".into());
    };
    let bytes = bytes.clone();
    let recognizer = state.recognizer.clone();
    run_blocking(move || {
        let img = image::load_from_memory(&bytes).map_err(|e| format!("imagem inválida: {e}"))?;
        scan(&img, &recognizer)
    })
    .await
}

/// Roda o trabalho pesado fora da thread da janela, para a tela não travar.
async fn run_blocking<F>(job: F) -> Result<ScanResult, String>
where
    F: FnOnce() -> Result<ScanResult, String> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(job).await.map_err(|e| e.to_string())?
}

/// Fatia o tabuleiro, classifica as 64 casas e normaliza a grade para a tela.
fn scan(img: &image::DynamicImage, recognizer: &Arc<PieceRecognizer>) -> Result<ScanResult, String> {
    let start = Instant::now();
    let board = slice_board(&Image::from_dynamic(img));
    let squares = recognizer.classify_board(&board.squares).map_err(|e| e.to_string())?;

    // A grade vem em pixels da imagem de trabalho (que pode ter sido ampliada);
    // em frações, a tela consegue desenhá-la sobre a imagem original em qualquer tamanho.
    let (w, h) = (board.image.width as f64, board.image.height as f64);
    let (rows, cols) = board.grid;
    Ok(ScanResult {
        squares: squares.iter().map(|s| s.map(String::from)).collect(),
        xs: cols.iter().map(|&x| x as f64 / w).collect(),
        ys: rows.iter().map(|&y| y as f64 / h).collect(),
        level: match board.level {
            Level::Gradient => "gradient",
            Level::SceneSearch => "scene",
        },
        score: board.score,
        ms: start.elapsed().as_millis(),
    })
}
