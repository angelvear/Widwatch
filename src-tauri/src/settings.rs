//! Ajustes del usuario, guardados en `%APPDATA%/io.github.angelvear.widwatch/settings.json`.

use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    #[default]
    En,
    Es,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TempUnit {
    #[default]
    C,
    F,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AppMode {
    /// Reloj clásico con temas.
    #[default]
    Clock,
    /// Temporizador Pomodoro configurable.
    Pomodoro,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Layer {
    /// Una ventana más.
    #[default]
    Normal,
    /// Siempre por encima del resto de ventanas.
    Top,
    /// Siempre por debajo: se comporta como un widget del escritorio.
    Bottom,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    pub language: Option<Language>,
    pub mode: AppMode,
    pub theme: String,
    pub scale: f64,
    pub layer: Layer,
    pub locked: bool,
    pub hour24: bool,
    pub show_seconds: bool,
    pub show_weather: bool,
    pub temp_unit: TempUnit,
    pub pomo_work_mins: u32,
    pub pomo_break_mins: u32,
    pub pomo_long_break_mins: u32,
    pub pomo_cycles_before_long: u32,
    pub pomo_auto_start: bool,
    pub pomo_sound: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            language: None,
            mode: AppMode::Clock,
            theme: "dotmatrix".into(),
            scale: 1.0,
            layer: Layer::Bottom,
            locked: false,
            hour24: true,
            show_seconds: true,
            show_weather: true,
            temp_unit: TempUnit::C,
            pomo_work_mins: 25,
            pomo_break_mins: 5,
            pomo_long_break_mins: 15,
            pomo_cycles_before_long: 4,
            pomo_auto_start: false,
            pomo_sound: true,
        }
    }
}

fn path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("settings.json"))
}

pub fn load(app: &AppHandle) -> Settings {
    path(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|txt| serde_json::from_str(&txt).ok())
        .unwrap_or_default()
}

pub fn save(app: &AppHandle, s: &Settings) {
    let Some(p) = path(app) else { return };
    if let Some(dir) = p.parent() {
        let _ = fs::create_dir_all(dir);
    }
    if let Ok(txt) = serde_json::to_string_pretty(s) {
        let _ = fs::write(p, txt);
    }
}
