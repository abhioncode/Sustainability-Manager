// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.pages["sustainable-sites"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("Sustainable Sites & Transport"),
		single_column: true,
	});
	wrapper._page = new SustainableSitesPage(page);
};

frappe.pages["sustainable-sites"].on_page_show = function (wrapper) {
	wrapper._page && wrapper._page.refresh();
};

// ── Credit definitions ────────────────────────────────────────────────────────

const SS_CREDITS = [
	{
		code: "LT-C3", name: "Access to Quality Transit", category: "LT - Location & Transportation",
		points: 5, prereq: false,
		description: "Building is within walking distance of quality transit stops.",
		fields: [
			{ key: "transit_stops_nearby", label: "Number of transit stops within 400m (bus) or 800m (rail)", type: "int" },
			{ key: "transit_type", label: "Highest transit type available", type: "select", options: ["None", "Bus", "Streetcar/LRT", "Metro/Rail", "Ferry"] },
			{ key: "daily_trips", label: "Daily transit trips (combined, weekday)", type: "float" },
		],
		calc(d) {
			const trips = d.daily_trips || 0;
			if (trips >= 144) return 5;
			if (trips >= 72) return 4;
			if (trips >= 36) return 3;
			if (trips >= 12) return 2;
			if (trips >= 4) return 1;
			return 0;
		},
	},
	{
		code: "LT-C4", name: "Bicycle Facilities", category: "LT - Location & Transportation",
		points: 1, prereq: false,
		description: "Provide bicycle storage and changing facilities for occupants.",
		fields: [
			{ key: "bike_storage_available", label: "Secure bicycle storage provided", type: "check" },
			{ key: "shower_facilities", label: "Shower / changing facilities available", type: "check" },
			{ key: "bike_spaces", label: "Number of bicycle storage spaces", type: "int" },
		],
		calc(d) { return (d.bike_storage_available && d.shower_facilities) ? 1 : 0; },
	},
	{
		code: "LT-C5", name: "Reduced Parking Footprint", category: "LT - Location & Transportation",
		points: 1, prereq: false,
		description: "Reduce parking capacity or provide preferred parking for green vehicles.",
		fields: [
			{ key: "total_parking_spaces", label: "Total parking spaces", type: "int" },
			{ key: "preferred_green_spaces", label: "Preferred spaces for green vehicles / carpools", type: "int" },
			{ key: "no_new_parking", label: "No new parking added since occupancy", type: "check" },
		],
		calc(d) {
			const total = d.total_parking_spaces || 0;
			const preferred = d.preferred_green_spaces || 0;
			const pct = total > 0 ? (preferred / total) * 100 : 0;
			return (pct >= 5 || d.no_new_parking) ? 1 : 0;
		},
	},
	{
		code: "SS-Prereq", name: "Site Assessment", category: "SS - Sustainable Sites",
		points: 0, prereq: true,
		description: "Complete a site assessment to inventory site conditions.",
		fields: [
			{ key: "assessment_completed", label: "Site assessment completed", type: "check" },
			{ key: "assessment_date", label: "Date completed", type: "date" },
			{ key: "assessor_name", label: "Assessor name / firm", type: "data" },
		],
		calc(d) { return d.assessment_completed ? 0 : 0; },
	},
	{
		code: "SS-C1", name: "Rainwater Management", category: "SS - Sustainable Sites",
		points: 2, prereq: false,
		description: "Manage stormwater to replicate natural site hydrology.",
		fields: [
			{ key: "site_area_m2", label: "Total site area (m²)", type: "float" },
			{ key: "managed_area_m2", label: "Impervious area managed on site (m²)", type: "float" },
			{ key: "strategies", label: "Management strategies used", type: "data", placeholder: "e.g. Bioretention, Green roof, Permeable paving" },
		],
		calc(d) {
			const total = d.site_area_m2 || 0;
			const managed = d.managed_area_m2 || 0;
			const pct = total > 0 ? (managed / total) * 100 : 0;
			if (pct >= 80) return 2;
			if (pct >= 50) return 1;
			return 0;
		},
		calcNote(d) {
			const total = d.site_area_m2 || 0;
			const managed = d.managed_area_m2 || 0;
			const pct = total > 0 ? ((managed / total) * 100).toFixed(1) : "0";
			return `${pct}% of site area managed — 50% = 1pt, 80% = 2pts`;
		},
	},
	{
		code: "SS-C2", name: "Heat Island Reduction", category: "SS - Sustainable Sites",
		points: 2, prereq: false,
		description: "Minimize heat island effect for non-roof and roof areas.",
		fields: [
			{ key: "total_paved_m2", label: "Total paved / non-roof hardscape (m²)", type: "float" },
			{ key: "compliant_paved_m2", label: "Compliant paved area — shaded, high-SRI, or open-grid (m²)", type: "float" },
			{ key: "total_roof_m2", label: "Total roof area (m²)", type: "float" },
			{ key: "compliant_roof_m2", label: "Compliant roof area — high-SRI, vegetated, or solar (m²)", type: "float" },
		],
		calc(d) {
			const total = (d.total_paved_m2 || 0) + (d.total_roof_m2 || 0);
			const compliant = (d.compliant_paved_m2 || 0) + (d.compliant_roof_m2 || 0);
			const pct = total > 0 ? (compliant / total) * 100 : 0;
			if (pct >= 75) return 2;
			if (pct >= 50) return 1;
			return 0;
		},
		calcNote(d) {
			const total = (d.total_paved_m2 || 0) + (d.total_roof_m2 || 0);
			const compliant = (d.compliant_paved_m2 || 0) + (d.compliant_roof_m2 || 0);
			const pct = total > 0 ? ((compliant / total) * 100).toFixed(1) : "0";
			return `${pct}% compliant — 50% = 1pt, 75% = 2pts`;
		},
	},
	{
		code: "SS-C3", name: "Light Pollution Reduction", category: "SS - Sustainable Sites",
		points: 1, prereq: false,
		description: "Reduce light trespass and sky glow from the building and site.",
		fields: [
			{ key: "lighting_controls", label: "Automatic lighting controls installed (exterior)", type: "check" },
			{ key: "photometric_plan", label: "Photometric plan completed", type: "check" },
			{ key: "zone", label: "Lighting zone (LZ0–LZ4)", type: "select", options: ["", "LZ0 - Undeveloped", "LZ1 - Rural", "LZ2 - Suburban", "LZ3 - Urban", "LZ4 - Special"] },
		],
		calc(d) { return (d.lighting_controls && d.photometric_plan) ? 1 : 0; },
	},
	{
		code: "SS-C4", name: "Site Management Policy", category: "SS - Sustainable Sites",
		points: 1, prereq: false,
		description: "Implement a site management policy to protect the site and reduce pollution.",
		fields: [
			{ key: "policy_in_place", label: "Site management policy adopted", type: "check" },
			{ key: "policy_date", label: "Date adopted", type: "date" },
			{ key: "policy_covers_ipm", label: "Policy covers integrated pest management", type: "check" },
			{ key: "policy_covers_erosion", label: "Policy covers erosion and sediment control", type: "check" },
		],
		calc(d) { return d.policy_in_place ? 1 : 0; },
	},
	{
		code: "SS-C5", name: "Place-Based Knowledge", category: "SS - Sustainable Sites",
		points: 2, prereq: false,
		description: "Document indigenous ecological knowledge and integrate it into site management.",
		fields: [
			{ key: "indigenous_consultation", label: "Indigenous / local community consultation conducted", type: "check" },
			{ key: "knowledge_documented", label: "Place-based ecological knowledge documented", type: "check" },
			{ key: "integrated_into_plan", label: "Knowledge integrated into site management plan", type: "check" },
		],
		calc(d) {
			if (d.indigenous_consultation && d.knowledge_documented && d.integrated_into_plan) return 2;
			if (d.indigenous_consultation && d.knowledge_documented) return 1;
			return 0;
		},
	},
	{
		code: "SS-C6", name: "Joint Use of Facilities", category: "SS - Sustainable Sites",
		points: 1, prereq: false,
		description: "Make building space and amenities available to the general public.",
		fields: [
			{ key: "joint_use_agreement", label: "Joint use agreement in place", type: "check" },
			{ key: "facilities_type", label: "Facilities made available", type: "data", placeholder: "e.g. Auditorium, Gym, Outdoor space" },
			{ key: "public_hours", label: "Hours available to public per week", type: "float" },
		],
		calc(d) { return d.joint_use_agreement ? 1 : 0; },
	},
];

// ── Page class ────────────────────────────────────────────────────────────────

class SustainableSitesPage {
	constructor(page) {
		this.page = page;
		this.location = null;
		this.data = {};   // credit_code → saved record
		this._setup_filters();
		this._render_shell();
		frappe.db.get_list("Sustainability Location",{limit:2,fields:["name"]}).then(r=>{if(r.length===1){this.location=r[0].name;this.location_field.set_value(r[0].name);this.load();}});
	}

	_setup_filters() {
		this.location_field = this.page.add_field({
			fieldtype: "Link",
			fieldname: "location",
			options: "Sustainability Location",
			label: __("Location"),
			change: () => {
				this.location = this.location_field.get_value();
				this.location && this.load();
			},
		});

		this.page.add_inner_button(__("View Scorecard"), () =>
			frappe.set_route("sustainability-scorecard")
		);
	}

	_render_shell() {
		this.$body = $(`<div class="sm-page-body" style="padding:16px;"></div>`)
			.appendTo(this.page.main);

		this.$body.html(
			`<div class="text-muted text-center" style="padding:60px;">
				${__("Select a location to view credits")}
			</div>`
		);
	}

	refresh() { if (this.location) this.load(); }

	load() {
		frappe.call({
			method: "sustainability_manager.sustainability_manager.api.get_credits",
			args: { location: this.location },
			callback: (r) => {
				this.data = r.message || {};
				this._render_credits();
			},
		});
	}

	_render_credits() {
		this.$body.empty();
		let currentCategory = null;

		SS_CREDITS.forEach((credit) => {
			if (credit.category !== currentCategory) {
				currentCategory = credit.category;
				$(`<h5 style="margin:24px 0 10px;color:var(--text-muted);font-size:13px;
					text-transform:uppercase;letter-spacing:.05em;border-bottom:2px solid #e0e0e0;
					padding-bottom:6px;">${currentCategory}</h5>`).appendTo(this.$body);
			}
			this._render_card(credit);
		});
	}

	_render_card(credit) {
		const saved = this.data[credit.code] || {};
		const ad = saved.assessment_data || {};
		const pts = saved.points_achieved || 0;
		const status = saved.status || "Not Started";

		const statusColors = {
			"Achieved": "#27ae60", "In Progress": "#f39c12",
			"Not Pursuing": "#95a5a6", "Not Started": "#e74c3c",
		};

		const $card = $(`
			<div class="sm-credit-card" data-code="${credit.code}"
				style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;
					margin-bottom:14px;overflow:hidden;">
				<div class="sm-card-header" style="display:flex;justify-content:space-between;
					align-items:center;padding:12px 16px;background:var(--subtle-fg);cursor:pointer;">
					<div style="display:flex;align-items:center;gap:10px;">
						<span style="background:#2d6a4f;color:#fff;border-radius:4px;
							padding:2px 8px;font-size:11px;font-weight:700;">${credit.code}</span>
						<span style="font-weight:600;font-size:14px;">${credit.name}</span>
						${credit.prereq ? '<span style="background:#6c757d;color:#fff;border-radius:4px;padding:1px 6px;font-size:10px;">PREREQ</span>' : ""}
					</div>
					<div style="display:flex;align-items:center;gap:8px;">
						${!credit.prereq ? `<span style="background:${statusColors[status] || "#e74c3c"};color:#fff;
							border-radius:12px;padding:2px 10px;font-size:12px;font-weight:600;">
							${pts} / ${credit.points} pts</span>` : `<span style="color:${saved.prerequisite_met ? "#27ae60" : "#e74c3c"};font-weight:700;font-size:13px;">
							${saved.prerequisite_met ? "✔ Met" : "✗ Not Met"}</span>`}
						<span class="toggle-chevron" style="font-size:16px;color:var(--text-muted);">▾</span>
					</div>
				</div>
				<div class="sm-card-body" style="padding:0;max-height:0;overflow:hidden;transition:max-height .3s,padding .3s;">
					<div style="padding:16px;">
						<p style="color:var(--text-muted);font-size:13px;margin-bottom:14px;">${credit.description}</p>
						<div class="sm-fields" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-bottom:14px;"></div>
						${credit.calcNote ? `<div class="sm-calc-note" style="background:#f0f7ff;border-radius:6px;padding:8px 12px;font-size:12px;color:#1a5276;margin-bottom:12px;"></div>` : ""}
						<div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;">
							<div style="flex:1;min-width:200px;">
								<label style="font-size:12px;color:var(--text-muted);font-weight:600;">Evidence Notes</label>
								<textarea class="sm-evidence" rows="2"
									style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;resize:vertical;background:var(--control-bg);color:var(--text-color);"
									placeholder="${__("Attach documents via the form — add notes here")}"></textarea>
							</div>
							<div style="display:flex;flex-direction:column;gap:6px;padding-top:18px;">
								<button class="btn btn-sm btn-primary sm-save-btn">${__("Save")}</button>
								<a class="sm-form-link" style="font-size:11px;color:#3498db;text-align:center;cursor:pointer;">${__("Open form →")}</a>
							</div>
						</div>
					</div>
				</div>
			</div>
		`).appendTo(this.$body);

		// Expand / collapse
		$card.find(".sm-card-header").on("click", function () {
			const $body = $card.find(".sm-card-body");
			const open = $body.css("max-height") !== "0px";
			$body.css({ "max-height": open ? "0px" : "800px", padding: open ? "0" : "" });
			$card.find(".toggle-chevron").text(open ? "▾" : "▴");
		});

		// Render fields
		const $fields = $card.find(".sm-fields");
		const fieldValues = {};

		credit.fields.forEach((f) => {
			const val = ad[f.key] !== undefined ? ad[f.key] : "";
			const $wrap = $(`<div><label style="font-size:12px;color:var(--text-muted);font-weight:600;display:block;margin-bottom:4px;">${f.label}</label></div>`);
			let $input;

			if (f.type === "check") {
				$input = $(`<input type="checkbox" style="width:18px;height:18px;cursor:pointer;">`);
				$input.prop("checked", !!val);
			} else if (f.type === "select") {
				$input = $(`<select style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);">`);
				(f.options || []).forEach(o => $input.append(`<option value="${o}" ${val == o ? "selected" : ""}>${o}</option>`));
			} else if (f.type === "date") {
				$input = $(`<input type="date" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);" value="${val}">`);
			} else {
				$input = $(`<input type="${f.type === "float" || f.type === "int" ? "number" : "text"}"
					style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);"
					value="${val}" placeholder="${f.placeholder || ""}"
					${f.type === "float" ? 'step="0.01"' : ""}>`);
			}

			fieldValues[f.key] = $input;
			$wrap.append($input);
			$fields.append($wrap);

			// Live calc on change
			$input.on("change input", () => {
				if (!credit.calc) return;
				const vals = this._collect_field_values(credit.fields, fieldValues);
				const pts = credit.calc(vals);
				$card.find(".sm-card-header .sm-pts-live").text(`${pts} / ${credit.points} pts`);
				if (credit.calcNote) {
					$card.find(".sm-calc-note").text(credit.calcNote(vals));
				}
			});
		});

		// Pre-fill evidence
		$card.find(".sm-evidence").val(saved.evidence_notes || "");

		// Initial calc note
		if (credit.calcNote) {
			$card.find(".sm-calc-note").text(credit.calcNote(ad));
		}

		// Save
		$card.find(".sm-save-btn").on("click", () => {
			const vals = this._collect_field_values(credit.fields, fieldValues);
			const pts = credit.calc ? credit.calc(vals) : (credit.prereq && vals[credit.fields[0]?.key] ? 0 : 0);
			const prereqMet = credit.prereq ? (vals[credit.fields[0]?.key] ? 1 : 0) : 0;
			const evidence = $card.find(".sm-evidence").val();

			this._save(credit, vals, pts, prereqMet, evidence, $card);
		});

		// Open form link
		$card.find(".sm-form-link").on("click", () => {
			if (saved.name) {
				frappe.set_route("Form", "Sustainability Credit", saved.name);
			} else {
				frappe.msgprint(__("Save first to open the full form."));
			}
		});
	}

	_collect_field_values(fields, fieldValues) {
		const vals = {};
		fields.forEach((f) => {
			const $input = fieldValues[f.key];
			if (!$input) return;
			if (f.type === "check") vals[f.key] = $input.prop("checked") ? 1 : 0;
			else if (f.type === "float") vals[f.key] = parseFloat($input.val()) || 0;
			else if (f.type === "int") vals[f.key] = parseInt($input.val()) || 0;
			else vals[f.key] = $input.val();
		});
		return vals;
	}

	_save(credit, vals, pts, prereqMet, evidence, $card) {
		const $btn = $card.find(".sm-save-btn").text(__("Saving…")).prop("disabled", true);

		frappe.call({
			method: "sustainability_manager.sustainability_manager.api.save_credit",
			args: {
				location: this.location,
				credit_code: credit.code,
				credit_name: credit.name,
				category: credit.category,
				points_possible: credit.points,
				points_achieved: pts,
				is_prerequisite: credit.prereq ? 1 : 0,
				prerequisite_met: prereqMet,
				status: pts >= credit.points && !credit.prereq ? "Achieved"
					: pts > 0 ? "In Progress" : "Not Started",
				assessment_data: JSON.stringify(vals),
				evidence_notes: evidence,
			},
			callback: (r) => {
				$btn.text(__("Save")).prop("disabled", false);
				if (r.message) {
					this.data[credit.code] = this.data[credit.code] || {};
					this.data[credit.code].name = r.message.name;
					this.data[credit.code].assessment_data = vals;
					this.data[credit.code].points_achieved = pts;
					frappe.show_alert({ message: __("{0} saved", [credit.name]), indicator: "green" });
				}
			},
			error: () => { $btn.text(__("Save")).prop("disabled", false); },
		});
	}
}
