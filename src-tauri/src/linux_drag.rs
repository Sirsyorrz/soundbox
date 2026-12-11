//! Drag-out for GTK. Replaces tauri-plugin-drag's GTK backend, which never
//! delivers a drop: it passes GDK_BUTTON1_MASK where GTK wants a button number
//! (drag-rs#103), and it disconnects drag-data-get on drop-performed, before
//! the target has asked for the data (drag-rs#84). The second one is fatal for
//! XWayland targets like DaVinci Resolve, which fetch the data asynchronously.

use std::cell::RefCell;
use std::path::PathBuf;

use gtk::gdk;
use gtk::gdk_pixbuf::{Colorspace, Pixbuf};
use gtk::glib::{self, ObjectExt, SignalHandlerId};
use gtk::prelude::*;

thread_local! {
    static HANDLERS: RefCell<Vec<SignalHandlerId>> = const { RefCell::new(Vec::new()) };
}

fn disconnect_all(window: &gtk::ApplicationWindow) {
    HANDLERS.with(|h| {
        for id in h.borrow_mut().drain(..) {
            window.disconnect(id);
        }
    });
    window.drag_source_unset();
}

/// Must run on the GTK main thread.
pub fn start(window: &gtk::ApplicationWindow, paths: Vec<PathBuf>) -> Result<(), String> {
    // A previous drag that never got drag-end would otherwise answer with stale paths.
    disconnect_all(window);

    let uris = paths
        .iter()
        .map(|p| glib::filename_to_uri(p, None).map(|u| u.to_string()))
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    window.drag_source_set(gdk::ModifierType::BUTTON1_MASK, &[], gdk::DragAction::COPY);
    window.drag_source_add_uri_targets();

    let data_get = window.connect_drag_data_get(move |_, _, data, _, _| {
        let refs: Vec<&str> = uris.iter().map(String::as_str).collect();
        data.set_uris(&refs);
    });
    // drag-end is the last signal on the source, after the data round-trip.
    let end = window.connect_drag_end(|w, _| {
        let w = w.clone();
        glib::idle_add_local_once(move || disconnect_all(&w));
    });
    HANDLERS.with(|h| h.borrow_mut().extend([data_get, end]));

    let targets = window.drag_source_get_target_list().ok_or("empty drag target list")?;
    let ctx = window
        .drag_begin_with_coordinates(&targets, gdk::DragAction::COPY, 1, None, -1, -1)
        .ok_or("gtk refused to start the drag")?;

    // The webview is already showing its own feedback; no ghost image.
    if let Some(icon) = Pixbuf::new(Colorspace::Rgb, true, 8, 1, 1) {
        icon.fill(0);
        ctx.drag_set_icon_pixbuf(&icon, 0, 0);
    }
    Ok(())
}
