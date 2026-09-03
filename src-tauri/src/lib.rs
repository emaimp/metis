use std::path::Path;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// Rename a file on disk, preserving extension.
/// `old_path` is the full path chosen via dialog (any location).
/// `new_name` is the LLM suggestion without extension.
/// Returns the new full path on success.
#[tauri::command]
fn rename_file(old_path: String, new_name: String) -> Result<String, String> {
    let old_path = Path::new(&old_path);

    if !old_path.exists() {
        return Err(format!("File does not exist: {}", old_path.display()));
    }
    if !old_path.is_file() {
        return Err(format!("Path is not a file: {}", old_path.display()));
    }

    let parent = old_path
        .parent()
        .ok_or_else(|| "Cannot determine parent directory".to_string())?;

    let extension = old_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("");

    // Sanitize new_name: trim, replace spaces with _, keep only alphanumeric, _, -
    let sanitized: String = new_name
        .trim()
        .chars()
        .map(|c| if c == ' ' { '_' } else { c })
        .filter(|c| c.is_alphanumeric() || *c == '_' || *c == '-')
        .collect();

    if sanitized.is_empty() {
        return Err("New name is empty after sanitization".to_string());
    }

    let new_filename = if extension.is_empty() {
        sanitized.clone()
    } else {
        format!("{}.{}", sanitized, extension)
    };

    let new_path = parent.join(&new_filename);

    if new_path.exists() {
        return Err(format!(
            "Destination already exists: {}",
            new_path.display()
        ));
    }

    std::fs::rename(old_path, &new_path)
        .map_err(|e| format!("Failed to rename: {}", e))?;

    Ok(new_path.to_string_lossy().to_string())
}

/// List existing file names in the same directory filtered by exact extension. Used to create the CSV for LLM.
#[tauri::command]
fn get_existing_files(dir: String, extension: String) -> Result<Vec<String>, String> {
    let dir_path = Path::new(&dir);
    if !dir_path.exists() || !dir_path.is_dir() {
        return Err(format!("Directory does not exist: {}", dir));
    }

    let ext_lower = extension.to_lowercase();
    let mut files = Vec::new();

    let entries = std::fs::read_dir(dir_path).map_err(|e| format!("Failed to read dir: {}", e))?;

    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                if ext.to_lowercase() == ext_lower.trim_start_matches('.').to_lowercase() {
                    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                        files.push(name.to_string());
                    }
                }
            } else if ext_lower.is_empty() || ext_lower == "." {
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    files.push(name.to_string());
                }
            }
        }
    }

    Ok(files)
}

/// Supported extensions for bulk operations (docs + images).
const SUPPORTED_EXTS: &[&str] = &[
    "txt", "pdf", "docx", // documents
    "png", "jpg", "jpeg", "gif", "webp", "bmp", // images
];

fn is_supported_ext(ext: &str) -> bool {
    let lower = ext.to_lowercase();
    SUPPORTED_EXTS.contains(&lower.as_str())
}

fn is_hidden_file_name(name: &str) -> bool {
    name.starts_with('.')
}

/// List existing categories (subdirectories) in a directory. Used for LLM existing_categories CSV.
#[tauri::command]
fn get_existing_categories(dir: String) -> Result<Vec<String>, String> {
    let dir_path = Path::new(&dir);
    if !dir_path.exists() || !dir_path.is_dir() {
        return Err(format!("Directory does not exist: {}", dir));
    }
    let entries = std::fs::read_dir(dir_path).map_err(|e| format!("Failed to read dir: {}", e))?;
    let mut cats = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                if !is_hidden_file_name(name) {
                    cats.push(name.to_string());
                }
            }
        }
    }
    cats.sort();
    Ok(cats)
}

/// Move a file into a category subdirectory (created if needed) inside its parent directory.
/// `category` is a single lowercase word (max 30 chars). Returns new path.
#[tauri::command]
fn move_to_category(old_path: String, category: String) -> Result<String, String> {
    let old_path = Path::new(&old_path);
    if !old_path.exists() {
        return Err(format!("File does not exist: {}", old_path.display()));
    }
    if !old_path.is_file() {
        return Err(format!("Path is not a file: {}", old_path.display()));
    }
    let parent = old_path
        .parent()
        .ok_or_else(|| "Cannot determine parent directory".to_string())?;
    // Sanitize category: lowercase, single word, max 30, alnum _ -
    let sanitized: String = category
        .trim()
        .to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    if sanitized.is_empty() {
        return Err("Category is empty after sanitization".to_string());
    }
    let sanitized = if sanitized.len() > 30 {
        sanitized[..30].to_string()
    } else {
        sanitized
    };
    // Single word: remove any remaining spaces (already filtered)
    if sanitized.contains(' ') {
        return Err("Category must be a single word".to_string());
    }
    let file_name = old_path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Cannot determine file name".to_string())?;
    let target_dir = parent.join(&sanitized);
    if !target_dir.exists() {
        std::fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create category dir: {}", e))?;
    }
    let new_path = target_dir.join(file_name);
    if new_path.exists() {
        return Err(format!(
            "Destination already exists: {}",
            new_path.display()
        ));
    }
    std::fs::rename(old_path, &new_path).map_err(|e| format!("Failed to move: {}", e))?;
    Ok(new_path.to_string_lossy().to_string())
}

/// List supported files (docs + images) in a directory (non-recursive, excludes hidden files). Used for bulk rename.
#[tauri::command]
fn list_supported_files(dir: String) -> Result<Vec<String>, String> {
    let dir_path = Path::new(&dir);
    if !dir_path.exists() || !dir_path.is_dir() {
        return Err(format!("Directory does not exist: {}", dir));
    }

    let entries = std::fs::read_dir(dir_path).map_err(|e| format!("Failed to read dir: {}", e))?;
    let mut files = Vec::new();

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let name = match path.file_name().and_then(|n| n.to_str()) {
            Some(n) => n,
            None => continue,
        };
        if is_hidden_file_name(name) {
            continue;
        }
        if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
            if is_supported_ext(ext) {
                files.push(path.to_string_lossy().to_string());
            }
        }
    }

    files.sort();
    Ok(files)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            rename_file,
            get_existing_files,
            get_existing_categories,
            move_to_category,
            list_supported_files
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
