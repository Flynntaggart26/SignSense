use tauri_plugin_updater::UpdaterExt;

#[tauri::command]
async fn check_for_update(app: tauri::AppHandle) -> Result<String, String> {
  let updater = app.updater().map_err(|e| e.to_string())?;
  let update = updater.check().await.map_err(|e| e.to_string())?;
  match update {
    Some(update) => {
      let body = update.body.unwrap_or_default();
      let version = update.version;
      Ok(format!("UPDATE_AVAILABLE|{}|{}", version, body))
    }
    None => Ok("UP_TO_DATE".to_string()),
  }
}

#[tauri::command]
async fn download_and_update(app: tauri::AppHandle) -> Result<String, String> {
  let updater = app.updater().map_err(|e| e.to_string())?;
  let update = updater.check().await.map_err(|e| e.to_string())?;
  let Some(update) = update else {
    return Ok("UP_TO_DATE".to_string());
  };
  update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
  Ok("INSTALLED".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_updater::Builder::new().build())
    .invoke_handler(tauri::generate_handler![check_for_update, download_and_update])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
