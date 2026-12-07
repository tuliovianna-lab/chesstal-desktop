//! Commands called by the page (through `invoke`) to scan an image.

use std::sync::Arc;
use std::time::Instant;

use chesstal::{Image, Level, PieceRecognizer, slice_board};
use serde::Serialize;
use tauri::ipc::{InvokeBody, Request};

use crate::AppState;

/// What the page gets back after a scan.
#[derive(Serialize)]
pub struct ScanResult {
    /// The 64 squares from a8 to h1, as FEN letters (`"K"`, `"p"`...) or `null` if empty.
    squares: Vec<Option<String>>,
    /// The 9 vertical grid lines, as fractions of the width (0..1).
    xs: Vec<f64>,
    /// The 9 horizontal grid lines, as fractions of the height (0..1).
    ys: Vec<f64>,
    /// `"gradient"` (cropped board) or `"scene"` (found inside a screenshot).
    level: &'static str,
    /// Light/dark alternation score of the grid (higher = more reliable).
    score: f64,
    /// Total time, in milliseconds.
    ms: u128,
}

/// Scans the image sent as bytes (chosen, pasted or dropped file).
///
/// The page sends raw bytes (`Uint8Array`), with no JSON conversion, which is much faster.
#[tauri::command]
pub async fn scan_bytes(request: Request<'_>, state: tauri::State<'_, AppState>) -> Result<ScanResult, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the image bytes".into());
    };
    let bytes = bytes.clone();
    let recognizer = state.recognizer.clone();
    run_blocking(move || {
        let img = image::load_from_memory(&bytes).map_err(|e| format!("invalid image: {e}"))?;
        scan(&img, &recognizer)
    })
    .await
}

/// Runs the heavy work off the window thread, so the UI does not freeze.
async fn run_blocking<F>(job: F) -> Result<ScanResult, String>
where
    F: FnOnce() -> Result<ScanResult, String> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(job).await.map_err(|e| e.to_string())?
}

/// Slices the board, classifies the 64 squares and normalizes the grid for the page.
fn scan(img: &image::DynamicImage, recognizer: &Arc<PieceRecognizer>) -> Result<ScanResult, String> {
    let start = Instant::now();
    let board = slice_board(&Image::from_dynamic(img));
    let squares = recognizer.classify_board(&board.squares).map_err(|e| e.to_string())?;

    // The grid comes in pixels of the working image (which may have been upscaled);
    // as fractions, the page can draw it over the original image at any size.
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
