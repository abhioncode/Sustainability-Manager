// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

const ALT_MODES = ["Carpool", "Bus / Public Transit", "Train / Metro / Rail", "Cycling / Bicycle", "Walking", "Work From Home (Full Time)"];
const VEHICLE_MODES = ["Private Car - Petrol/Diesel", "Private Car - Electric / Hybrid", "Carpool", "Motorcycle"];

frappe.ui.form.on("Transportation Survey", {
	refresh(frm) {
		frm.trigger("toggle_vehicle_fields");
	},

	primary_commute_mode(frm) {
		frm.trigger("toggle_vehicle_fields");
		frm.trigger("calc_mode_category");
	},

	toggle_vehicle_fields(frm) {
		const isVehicle = VEHICLE_MODES.includes(frm.doc.primary_commute_mode);
		frm.toggle_display(["fuel_type", "vehicle_co2e_g_per_km", "is_carpool", "carpool_occupants"], isVehicle);
		frm.toggle_display(["wfh_days_per_week"], frm.doc.primary_commute_mode !== "Work From Home (Full Time)");
	},

	calc_mode_category(frm) {
		const mode = frm.doc.primary_commute_mode || "";
		let category = "Single Occupancy Vehicle (SOV)";
		if (["Cycling / Bicycle", "Walking", "Private Car - Electric / Hybrid"].includes(mode)) {
			category = "Zero Emission";
		} else if (ALT_MODES.includes(mode)) {
			category = "Alternative Transportation";
		}
		frm.set_value("commute_mode_category", category);
	}
});
