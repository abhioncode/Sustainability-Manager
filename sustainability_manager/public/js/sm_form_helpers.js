// Shared helpers for Sustainability Manager doctype forms.
// Loaded on every desk page via app_include_js in hooks.py.

window.sm = window.sm || {};

// Load (and cache) the Sustainability Settings Single doc.
// Returns a Promise resolving to the doc — safe to call repeatedly.
window.sm.get_settings = function () {
	if (window.sm._settings_promise) return window.sm._settings_promise;
	window.sm._settings_promise = frappe.db
		.get_doc("Sustainability Settings", "Sustainability Settings")
		.catch(() => ({}));
	return window.sm._settings_promise;
};

// Invalidate the cache (call after Settings save).
window.sm.invalidate_settings = function () {
	delete window.sm._settings_promise;
};

// Apply the Data Source Mode rules to an invoice/order link field.
//   mode: "Manual" | "From Purchase Invoice" | "From Purchase Order" | "Both"
window.sm.apply_source_mode = function (frm, fieldname, mode) {
	const isManual = mode === "Manual";
	const isInvoice = mode && mode.startsWith("From");
	frm.toggle_display(fieldname, !isManual);
	frm.toggle_reqd(fieldname, isInvoice);
};

// Refresh handler: each doctype calls this from its own refresh().
//   spec: { source_field, source_doctype_field, sub_meter_field, renewable_section, demand_response_field }
window.sm.apply_settings_to_form = async function (frm, spec) {
	const s = await window.sm.get_settings();
	if (!s) return;

	if (spec.source_field) {
		window.sm.apply_source_mode(frm, spec.source_doctype_field, s[spec.source_field]);
	}
	if (spec.sub_meter_field) {
		frm.toggle_display(spec.sub_meter_field, !!s.enable_sub_metering);
	}
	if (spec.renewable_section) {
		frm.toggle_display(spec.renewable_section, !!s.enable_self_generation);
	}
	if (spec.demand_response_field) {
		frm.toggle_display(spec.demand_response_field, !!s.demand_response_enrolled);
	}
};

// Invalidate cache when Settings is saved so other open forms see the change after refresh.
frappe.ui.form.on("Sustainability Settings", {
	after_save() {
		window.sm.invalidate_settings();
	},
});
