// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt

frappe.pages["indoor-environment"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Indoor Environment"), single_column: true });
	wrapper._page = new IndoorEnvPage(page);
};
frappe.pages["indoor-environment"].on_page_show = function (wrapper) { wrapper._page && wrapper._page.refresh(); };

const IEQ_CREDITS = [
	{
		code: "IEQ-Prereq-1", name: "Minimum Indoor Air Quality",
		category: "IEQ - Indoor Environmental Quality", points: 0, prereq: true,
		description: "Meet ASHRAE 62.1 ventilation requirements and implement IAQ best practices.",
		fields: [
			{ key: "ashrae_compliant", label: "ASHRAE 62.1 ventilation rate compliant", type: "check" },
			{ key: "maintenance_program", label: "HVAC maintenance program in place", type: "check" },
			{ key: "last_iaq_assessment", label: "Date of last IAQ assessment", type: "date" },
		],
		calc() { return 0; },
	},
	{
		code: "IEQ-Prereq-2", name: "Tobacco Smoke Control",
		category: "IEQ - Indoor Environmental Quality", points: 0, prereq: true,
		description: "Prohibit smoking inside the building and within 7.5m of entries.",
		fields: [
			{ key: "no_smoking_policy", label: "No-smoking policy in place", type: "check" },
			{ key: "policy_date", label: "Policy date", type: "date" },
			{ key: "buffer_distance_m", label: "Smoke-free buffer distance from entries (m)", type: "float" },
		],
		calc() { return 0; },
	},
	{
		code: "IEQ-Prereq-3", name: "Green Cleaning Policy",
		category: "IEQ - Indoor Environmental Quality", points: 0, prereq: true,
		description: "Establish a green cleaning policy covering products, equipment, and procedures.",
		fields: [
			{ key: "policy_adopted", label: "Green cleaning policy adopted", type: "check" },
			{ key: "policy_date", label: "Date adopted", type: "date" },
			{ key: "green_products_required", label: "Policy requires environmentally preferable products", type: "check" },
			{ key: "custodial_training", label: "Custodial staff training program in place", type: "check" },
		],
		calc() { return 0; },
	},
	{
		code: "IEQ-Prereq-4", name: "Integrated Pest Management Policy",
		category: "IEQ - Indoor Environmental Quality", points: 0, prereq: true,
		description: "Establish an IPM policy that minimises chemical pesticide use.",
		fields: [
			{ key: "ipm_plan_in_place", label: "IPM plan in place", type: "check" },
			{ key: "plan_date", label: "Plan date", type: "date" },
			{ key: "chemical_use_minimised", label: "Chemical pesticide use minimised / documented", type: "check" },
		],
		calc() { return 0; },
	},
	{
		code: "IEQ-C1", name: "Interior Lighting",
		category: "IEQ - Indoor Environmental Quality", points: 2, prereq: false,
		description: "Provide individual lighting controls and quality lighting in regularly occupied spaces.",
		fields: [
			{ key: "individual_controls_pct", label: "% of workstations with individual lighting controls", type: "float" },
			{ key: "multi_level_controls", label: "Multi-level lighting controls provided", type: "check" },
			{ key: "lighting_survey_done", label: "Post-occupancy lighting survey completed", type: "check" },
		],
		calc(d) {
			const pct = d.individual_controls_pct || 0;
			if (pct >= 90 && d.multi_level_controls) return 2;
			if (pct >= 50) return 1;
			return 0;
		},
		calcNote(d) { return `${d.individual_controls_pct||0}% with individual controls — 50%=1pt, 90%+multi-level=2pts`; },
	},
	{
		code: "IEQ-C2", name: "Daylight",
		category: "IEQ - Indoor Environmental Quality", points: 3, prereq: false,
		description: "Provide daylight to regularly occupied spaces to connect occupants with the outdoors.",
		fields: [
			{ key: "total_occupied_m2", label: "Total regularly occupied area (m²)", type: "float" },
			{ key: "daylit_m2", label: "Daylit area achieving 300–3,000 lux (m²)", type: "float" },
			{ key: "method", label: "Measurement / calculation method", type: "select", options: ["", "Simulation", "Measurement", "Prescriptive"] },
		],
		calc(d) {
			const total = d.total_occupied_m2 || 0;
			const daylit = d.daylit_m2 || 0;
			const pct = total > 0 ? (daylit / total) * 100 : 0;
			if (pct >= 90) return 3;
			if (pct >= 75) return 2;
			if (pct >= 55) return 1;
			return 0;
		},
		calcNote(d) {
			const total = d.total_occupied_m2 || 0, daylit = d.daylit_m2 || 0;
			const pct = total > 0 ? ((daylit/total)*100).toFixed(1) : "0";
			return `${pct}% daylit — 55%=1pt, 75%=2pts, 90%=3pts`;
		},
	},
	{
		code: "IEQ-C3", name: "Quality Views",
		category: "IEQ - Indoor Environmental Quality", points: 1, prereq: false,
		description: "Provide quality views to the exterior for building occupants.",
		fields: [
			{ key: "total_occupied_m2", label: "Total regularly occupied area (m²)", type: "float" },
			{ key: "views_m2", label: "Area with direct line-of-sight to exterior (m²)", type: "float" },
			{ key: "view_quality", label: "Views include vegetation, sky, or movement", type: "check" },
		],
		calc(d) {
			const total = d.total_occupied_m2 || 0, views = d.views_m2 || 0;
			const pct = total > 0 ? (views/total)*100 : 0;
			return (pct >= 75 && d.view_quality) ? 1 : 0;
		},
		calcNote(d) {
			const total = d.total_occupied_m2 || 0, views = d.views_m2 || 0;
			return `${total>0?((views/total)*100).toFixed(1):0}% with views — need ≥75% + quality content`;
		},
	},
	{
		code: "IEQ-C4", name: "Acoustic Performance",
		category: "IEQ - Indoor Environmental Quality", points: 1, prereq: false,
		description: "Meet acoustic performance requirements for background noise and reverberation.",
		fields: [
			{ key: "background_noise_dba", label: "Measured background noise level (dBA)", type: "float" },
			{ key: "meets_noise_threshold", label: "Meets maximum background noise (35 dBA for offices)", type: "check" },
			{ key: "reverberation_compliant", label: "Reverberation time compliant for space type", type: "check" },
			{ key: "acoustic_assessment_date", label: "Date of acoustic assessment", type: "date" },
		],
		calc(d) { return (d.meets_noise_threshold && d.reverberation_compliant) ? 1 : 0; },
	},
	{
		code: "IEQ-C5", name: "Enhanced IAQ Strategies",
		category: "IEQ - Indoor Environmental Quality", points: 2, prereq: false,
		description: "Implement additional IAQ measures such as entryway systems and monitoring.",
		fields: [
			{ key: "entryway_systems", label: "Walk-off entryway systems at all primary entrances", type: "check" },
			{ key: "co2_monitoring", label: "CO₂ monitoring in all densely occupied spaces", type: "check" },
			{ key: "exhaust_separated", label: "Exhaust of hazardous spaces isolated from occupied zones", type: "check" },
			{ key: "outdoor_air_monitoring", label: "Outdoor air delivery monitoring in place", type: "check" },
		],
		calc(d) {
			const count = [d.entryway_systems, d.co2_monitoring, d.exhaust_separated, d.outdoor_air_monitoring].filter(Boolean).length;
			if (count >= 3) return 2;
			if (count >= 1) return 1;
			return 0;
		},
		calcNote(d) {
			const c = [d.entryway_systems, d.co2_monitoring, d.exhaust_separated, d.outdoor_air_monitoring].filter(Boolean).length;
			return `${c}/4 strategies implemented — 1 strategy=1pt, 3+ strategies=2pts`;
		},
	},
	{
		code: "IEQ-C6", name: "Low-Emitting Materials",
		category: "IEQ - Indoor Environmental Quality", points: 3, prereq: false,
		description: "Use low-emitting materials for interior products, finishes, and furnishings.",
		fields: [
			{ key: "flooring_compliant", label: "Flooring products meet low-VOC standards", type: "check" },
			{ key: "paints_compliant", label: "Paints and coatings meet low-VOC standards", type: "check" },
			{ key: "adhesives_compliant", label: "Adhesives and sealants meet low-VOC standards", type: "check" },
			{ key: "furniture_compliant", label: "Furniture and furnishings meet low-emitting standards", type: "check" },
			{ key: "composite_wood_compliant", label: "Composite wood / agrifiber products compliant", type: "check" },
		],
		calc(d) {
			const count = [d.flooring_compliant, d.paints_compliant, d.adhesives_compliant, d.furniture_compliant, d.composite_wood_compliant].filter(Boolean).length;
			if (count >= 5) return 3;
			if (count >= 3) return 2;
			if (count >= 1) return 1;
			return 0;
		},
		calcNote(d) {
			const c = [d.flooring_compliant,d.paints_compliant,d.adhesives_compliant,d.furniture_compliant,d.composite_wood_compliant].filter(Boolean).length;
			return `${c}/5 categories compliant — 1=1pt, 3=2pts, 5=3pts`;
		},
	},
	{
		code: "IEQ-C7", name: "Green Cleaning Program",
		category: "IEQ - Indoor Environmental Quality", points: 2, prereq: false,
		description: "Implement a comprehensive green cleaning program with documented procedures.",
		fields: [
			{ key: "program_documented", label: "Green cleaning program documented and implemented", type: "check" },
			{ key: "green_products_pct", label: "% of cleaning products that are green-certified", type: "float" },
			{ key: "green_equipment", label: "Green-certified cleaning equipment used", type: "check" },
			{ key: "custodial_trained", label: "Custodial staff trained on green cleaning", type: "check" },
		],
		calc(d) {
			const pct = d.green_products_pct || 0;
			if (d.program_documented && pct >= 75 && d.green_equipment && d.custodial_trained) return 2;
			if (d.program_documented && pct >= 30) return 1;
			return 0;
		},
		calcNote(d) { return `${d.green_products_pct||0}% green products — 30%+program=1pt, 75%+equipment+training=2pts`; },
	},
	{
		code: "IEQ-C8", name: "Integrated Pest Management",
		category: "IEQ - Indoor Environmental Quality", points: 1, prereq: false,
		description: "Implement IPM measures that reduce chemical pesticide use.",
		fields: [
			{ key: "ipm_implemented", label: "IPM program actively implemented", type: "check" },
			{ key: "inspections_per_year", label: "Pest inspections per year", type: "int" },
			{ key: "chemical_applications", label: "Chemical pesticide applications in reporting period", type: "int" },
			{ key: "records_maintained", label: "IPM records maintained and available", type: "check" },
		],
		calc(d) { return (d.ipm_implemented && d.records_maintained) ? 1 : 0; },
	},
	{
		code: "IEQ-C9", name: "Occupant Comfort Survey",
		category: "IEQ - Indoor Environmental Quality", points: 1, prereq: false,
		description: "Survey occupants on thermal, acoustic, visual, and IAQ satisfaction. Tracked via Employee Satisfaction Survey doctype.",
		fields: [
			{ key: "survey_conducted", label: "Survey conducted in reporting period", type: "check" },
			{ key: "survey_period", label: "Survey period reference", type: "data", placeholder: "e.g. 2025-Annual" },
		],
		calc(d) { return 0; },
	},
];

class IndoorEnvPage {
	constructor(page) {
		this.page = page; this.location = null; this.data = {};
		this._setup_filters(); this._render_shell();
		frappe.db.get_list("Sustainability Location",{limit:2,fields:["name"]}).then(r=>{if(r.length===1){this.location=r[0].name;this.location_field.set_value(r[0].name);this.load();}});
	}
	_setup_filters() {
		this.location_field = this.page.add_field({
			fieldtype: "Link", fieldname: "location", options: "Sustainability Location", label: __("Location"),
			change: () => { this.location = this.location_field.get_value(); this.location && this.load(); },
		});
		this.page.add_inner_button(__("Satisfaction Surveys"), () => frappe.set_route("List", "Employee Satisfaction Survey"));
		this.page.add_inner_button(__("View Scorecard"), () => frappe.set_route("sustainability-scorecard"));
	}
	_render_shell() {
		this.$body = $(`<div style="padding:16px;"></div>`).appendTo(this.page.main);
		this.$body.html(`<div class="text-muted text-center" style="padding:60px;">${__("Select a location to view credits")}</div>`);
	}
	refresh() { if (this.location) this.load(); }
	load() {
		frappe.call({
			method: "sustainability_manager.sustainability_manager.api.get_credits",
			args: { location: this.location },
			callback: (r) => { this.data = r.message || {}; this._render(); },
		});
	}
	_render() {
		this.$body.empty();
		// Show satisfaction survey summary if available
		this._render_survey_banner();
		IEQ_CREDITS.forEach(c => this._card(c));
	}
	_render_survey_banner() {
		frappe.db.get_value("Employee Satisfaction Survey",
			{ location: this.location, docstatus: 1 },
			["satisfied_pct", "points_achieved", "survey_period"],
			(r) => {
				if (r && r.satisfied_pct) {
					$(`<div style="background:#e8f5e9;border:1px solid #a5d6a7;border-radius:8px;padding:12px 16px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;">
						<span style="font-size:13px;">📋 <strong>IEQ-C9 Occupant Comfort:</strong> Latest survey (${r.survey_period}) — ${r.satisfied_pct.toFixed(1)}% avg satisfaction</span>
						<span style="background:${r.points_achieved>=1?"#27ae60":"#e74c3c"};color:#fff;border-radius:12px;padding:2px 10px;font-size:12px;font-weight:700;">${r.points_achieved} / 1 pts</span>
					</div>`).prependTo(this.$body);
				}
			}
		);
	}
	_card(credit) {
		const saved = this.data[credit.code] || {}, ad = saved.assessment_data || {}, pts = saved.points_achieved || 0;
		const statusColors = { "Achieved":"#27ae60","In Progress":"#f39c12","Not Pursuing":"#95a5a6","Not Started":"#e74c3c" };
		const status = saved.status || "Not Started";

		const $card = $(`
			<div style="background:var(--card-bg);border:1px solid var(--border-color);border-radius:8px;margin-bottom:14px;overflow:hidden;">
				<div class="sm-hdr" style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:var(--subtle-fg);cursor:pointer;">
					<div style="display:flex;align-items:center;gap:10px;">
						<span style="background:#1a237e;color:#fff;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:700;">${credit.code}</span>
						<span style="font-weight:600;font-size:14px;">${credit.name}</span>
						${credit.prereq?'<span style="background:#6c757d;color:#fff;border-radius:4px;padding:1px 6px;font-size:10px;margin-left:4px;">PREREQ</span>':""}
					</div>
					<div style="display:flex;align-items:center;gap:8px;">
						${!credit.prereq?`<span style="background:${statusColors[status]};color:#fff;border-radius:12px;padding:2px 10px;font-size:12px;font-weight:600;">${pts} / ${credit.points} pts</span>`:`<span style="color:${saved.prerequisite_met?"#27ae60":"#e74c3c"};font-weight:700;">${saved.prerequisite_met?"✔ Met":"✗ Not Met"}</span>`}
						<span class="chev" style="font-size:16px;color:var(--text-muted);">▾</span>
					</div>
				</div>
				<div class="sm-bdy" style="max-height:0;overflow:hidden;transition:max-height .3s;">
					<div style="padding:16px;">
						<p style="color:var(--text-muted);font-size:13px;margin-bottom:14px;">${credit.description}</p>
						${credit.code==="IEQ-C9"?`<div style="background:#e3f2fd;border-radius:6px;padding:10px;margin-bottom:12px;font-size:12px;">Data is captured via <strong>Employee Satisfaction Survey</strong> doctype. Use the button above to manage surveys. Points are auto-calculated from the latest submitted survey.</div>`:""}
						<div class="sm-flds" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-bottom:14px;"></div>
						${credit.calcNote?`<div class="sm-note" style="background:#fef9e7;border-radius:6px;padding:8px 12px;font-size:12px;color:#7d6608;margin-bottom:12px;"></div>`:""}
						<div style="display:flex;gap:10px;align-items:flex-start;">
							<div style="flex:1;">
								<label style="font-size:12px;color:var(--text-muted);font-weight:600;">Evidence Notes</label>
								<textarea class="sm-ev" rows="2" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;resize:vertical;background:var(--control-bg);color:var(--text-color);"></textarea>
							</div>
							<div style="display:flex;flex-direction:column;gap:6px;padding-top:18px;">
								<button class="btn btn-sm btn-primary sm-sv">${__("Save")}</button>
								<a class="sm-fl" style="font-size:11px;color:#3498db;text-align:center;cursor:pointer;">${__("Open form →")}</a>
							</div>
						</div>
					</div>
				</div>
			</div>`).appendTo(this.$body);

		$card.find(".sm-hdr").on("click",()=>{const $b=$card.find(".sm-bdy"),open=$b.css("max-height")!=="0px";$b.css("max-height",open?"0px":"900px");$card.find(".chev").text(open?"▾":"▴");});

		const fv={};
		credit.fields.forEach(f=>{
			const val=ad[f.key]!==undefined?ad[f.key]:"";
			const $w=$(`<div><label style="font-size:12px;color:var(--text-muted);font-weight:600;display:block;margin-bottom:4px;">${f.label}</label></div>`);
			let $i;
			if(f.type==="check"){$i=$(`<input type="checkbox">`);$i.prop("checked",!!val);}
			else if(f.type==="select"){$i=$(`<select style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);">`);(f.options||[]).forEach(o=>$i.append(`<option value="${o}" ${val==o?"selected":""}>${o}</option>`));}
			else{$i=$(`<input type="${["float","int"].includes(f.type)?"number":"text"}" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);" value="${val}" placeholder="${f.placeholder||""}" ${f.type==="float"?'step="0.01"':""}>`)}
			fv[f.key]=$i;$w.append($i);$card.find(".sm-flds").append($w);
			$i.on("change input",()=>credit.calcNote&&$card.find(".sm-note").text(credit.calcNote(this._vals(credit.fields,fv))));
		});

		$card.find(".sm-ev").val(saved.evidence_notes||"");
		if(credit.calcNote)$card.find(".sm-note").text(credit.calcNote(ad));

		$card.find(".sm-sv").on("click",()=>{const v=this._vals(credit.fields,fv),p=credit.calc?credit.calc(v):0;this._save(credit,v,p,credit.prereq?(v[credit.fields[0]?.key]?1:0):0,$card.find(".sm-ev").val(),$card);});
		$card.find(".sm-fl").on("click",()=>saved.name?frappe.set_route("Form","Sustainability Credit",saved.name):frappe.msgprint(__("Save first.")));
	}
	_vals(fields,fv){const v={};fields.forEach(f=>{const $i=fv[f.key];if(!$i)return;v[f.key]=f.type==="check"?($i.prop("checked")?1:0):f.type==="float"?parseFloat($i.val())||0:f.type==="int"?parseInt($i.val())||0:$i.val();});return v;}
	_save(credit,vals,pts,prereqMet,evidence,$card){
		const $btn=$card.find(".sm-sv").text(__("Saving…")).prop("disabled",true);
		frappe.call({method:"sustainability_manager.sustainability_manager.api.save_credit",args:{location:this.location,credit_code:credit.code,credit_name:credit.name,category:credit.category,points_possible:credit.points,points_achieved:pts,is_prerequisite:credit.prereq?1:0,prerequisite_met:prereqMet,status:pts>=credit.points&&!credit.prereq?"Achieved":pts>0?"In Progress":"Not Started",assessment_data:JSON.stringify(vals),evidence_notes:evidence},
		callback:(r)=>{$btn.text(__("Save")).prop("disabled",false);r.message&&(this.data[credit.code]=Object.assign(this.data[credit.code]||{},{name:r.message.name,assessment_data:vals,points_achieved:pts}),frappe.show_alert({message:__("{0} saved",[credit.name]),indicator:"green"}));},
		error:()=>$btn.text(__("Save")).prop("disabled",false)});
	}
}
