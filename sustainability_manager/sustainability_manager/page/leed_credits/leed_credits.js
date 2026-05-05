// Copyright (c) 2026, Abhishek Shah and contributors
// For license information, please see license.txt
//
// Consolidated LEED Credit Detail page — replaces 5 separate category pages
// (sustainable-sites, energy-atmosphere, materials-waste, indoor-environment,
// additional-credits) with one tabbed view sharing a single location filter.

frappe.pages["leed-credits"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: __("LEED Credit Detail"),
		single_column: true,
	});
	wrapper._page = new LEEDCreditsPage(page);
};
frappe.pages["leed-credits"].on_page_show = function (wrapper) {
	wrapper._page && wrapper._page.refresh();
};

// ── Credit definitions ────────────────────────────────────────────────────────
// One array per category. Each credit: { code, name, points, prereq, description, fields, calc, calcNote }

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
		calc(d) { return 0; },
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
			const total = d.site_area_m2 || 0, managed = d.managed_area_m2 || 0;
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

const EA_CREDITS = [
	{
		code: "EA-Prereq-1", name: "Energy Efficiency Best Management Practices",
		category: "EA - Energy & Atmosphere", points: 0, prereq: true,
		description: "Implement energy efficiency best management practices for all major systems.",
		fields: [
			{ key: "bmp_policy_adopted", label: "Best management practices policy adopted", type: "check" },
			{ key: "policy_date", label: "Date adopted", type: "date" },
			{ key: "covers_hvac", label: "Covers HVAC systems", type: "check" },
			{ key: "covers_lighting", label: "Covers lighting systems", type: "check" },
			{ key: "covers_plug_loads", label: "Covers plug loads and appliances", type: "check" },
		],
		calc(d) { return 0; },
	},
	{
		code: "EA-Prereq-4", name: "Fundamental Refrigerant Management",
		category: "EA - Energy & Atmosphere", points: 0, prereq: true,
		description: "Do not use CFC-based refrigerants in HVAC&R systems.",
		fields: [
			{ key: "no_cfc_refrigerants", label: "No CFC-based refrigerants in HVAC&R systems", type: "check" },
			{ key: "phase_out_plan", label: "Phase-out plan in place if CFCs present", type: "check" },
			{ key: "refrigerant_types", label: "Refrigerant types currently used", type: "data", placeholder: "e.g. R-410A, R-32, R-134a" },
		],
		calc(d) { return 0; },
	},
	{
		code: "EA-C5", name: "Enhanced Refrigerant Management",
		category: "EA - Energy & Atmosphere", points: 1, prereq: false,
		description: "Select refrigerants with lower global warming potential and track leakage.",
		fields: [
			{ key: "gwp_below_threshold", label: "All refrigerants have GWP < 50", type: "check" },
			{ key: "annual_leakage_pct", label: "Annual refrigerant leakage rate (%)", type: "float" },
			{ key: "leak_detection_installed", label: "Automated leak detection installed", type: "check" },
			{ key: "lccp_calculated", label: "Life-Cycle Climate Performance (LCCP) calculated", type: "check" },
		],
		calc(d) {
			const leakage = d.annual_leakage_pct || 0;
			return (d.gwp_below_threshold || leakage <= 2) ? 1 : 0;
		},
		calcNote(d) {
			const leakage = d.annual_leakage_pct || 0;
			return `Leakage rate: ${leakage}% — threshold is ≤2% for compliance`;
		},
	},
];

const MR_CREDITS = [
	{
		code: "MR-Prereq-1", name: "Purchasing Policy",
		category: "MR - Materials & Resources", points: 0, prereq: true,
		description: "Establish a purchasing policy for ongoing consumables, lamps, and facility improvements.",
		fields: [
			{ key: "policy_adopted", label: "Purchasing policy adopted", type: "check" },
			{ key: "policy_date", label: "Date adopted", type: "date" },
			{ key: "covers_consumables", label: "Covers ongoing consumables", type: "check" },
			{ key: "covers_lamps", label: "Covers lamps and lighting", type: "check" },
			{ key: "covers_facility", label: "Covers facility maintenance and renovations", type: "check" },
		],
		calc() { return 0; },
	},
	{
		code: "MR-Prereq-2", name: "Solid Waste Management Policy",
		category: "MR - Materials & Resources", points: 0, prereq: true,
		description: "Establish a solid waste management policy for ongoing consumables and facility maintenance.",
		fields: [
			{ key: "waste_policy_adopted", label: "Solid waste management policy adopted", type: "check" },
			{ key: "waste_policy_date", label: "Date adopted", type: "date" },
			{ key: "recycling_program", label: "Recycling program in place", type: "check" },
			{ key: "waste_tracking", label: "Waste generation tracked", type: "check" },
		],
		calc() { return 0; },
	},
	{
		code: "MR-C1", name: "Purchasing – Ongoing Consumables",
		category: "MR - Materials & Resources", points: 1, prereq: false,
		description: "Purchase ongoing consumables (paper, toner, binders) that meet sustainability criteria.",
		fields: [
			{ key: "total_purchases_value", label: "Total consumable purchases value (reporting period)", type: "float" },
			{ key: "sustainable_purchases_value", label: "Value meeting sustainability criteria", type: "float" },
			{ key: "criteria_used", label: "Criteria applied", type: "data", placeholder: "e.g. FSC, recycled content ≥30%, Energy Star" },
		],
		calc(d) {
			const total = d.total_purchases_value || 0, sust = d.sustainable_purchases_value || 0;
			return total > 0 && (sust / total) >= 0.40 ? 1 : 0;
		},
		calcNote(d) {
			const total = d.total_purchases_value || 0, sust = d.sustainable_purchases_value || 0;
			const pct = total > 0 ? ((sust / total) * 100).toFixed(1) : "0";
			return `${pct}% sustainable — need ≥40% by cost to earn 1 point`;
		},
	},
	{
		code: "MR-C2", name: "Purchasing – Lamps",
		category: "MR - Materials & Resources", points: 1, prereq: false,
		description: "Purchase lamps with low mercury content. Eliminate all fluorescent/mercury lamps.",
		fields: [
			{ key: "no_mercury_lamps", label: "No mercury-containing lamps in use", type: "check" },
			{ key: "all_led", label: "Fully converted to LED", type: "check" },
			{ key: "mercury_lamps_remaining", label: "Number of mercury-containing lamps remaining", type: "int" },
		],
		calc(d) { return (d.no_mercury_lamps || d.all_led) ? 1 : 0; },
	},
	{
		code: "MR-C3", name: "Purchasing – Facility Maintenance & Renovations",
		category: "MR - Materials & Resources", points: 1, prereq: false,
		description: "Purchase sustainable products for facility maintenance, renovations, and additions.",
		fields: [
			{ key: "facility_purchases_value", label: "Total facility maintenance purchase value", type: "float" },
			{ key: "sustainable_facility_value", label: "Value meeting sustainability criteria", type: "float" },
			{ key: "criteria_used", label: "Criteria applied", type: "data", placeholder: "e.g. EPD, recycled content, certified wood" },
		],
		calc(d) {
			const total = d.facility_purchases_value || 0, sust = d.sustainable_facility_value || 0;
			return total > 0 && (sust / total) >= 0.45 ? 1 : 0;
		},
		calcNote(d) {
			const total = d.facility_purchases_value || 0, sust = d.sustainable_facility_value || 0;
			const pct = total > 0 ? ((sust / total) * 100).toFixed(1) : "0";
			return `${pct}% sustainable — need ≥45% by cost to earn 1 point`;
		},
	},
];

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
			const total = d.total_occupied_m2 || 0, daylit = d.daylit_m2 || 0;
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
		description: "Survey occupants on thermal, acoustic, visual, and IAQ satisfaction. Tracked via Comfort Survey doctype.",
		fields: [
			{ key: "survey_conducted", label: "Survey conducted in reporting period", type: "check" },
			{ key: "survey_period", label: "Survey period reference", type: "data", placeholder: "e.g. 2025-Annual" },
		],
		calc(d) { return 0; },
	},
];

const ADD_CREDITS = [
	{
		code: "IN-C1-a", name: "Innovation Strategy 1", category: "IN - Innovation", points: 1, prereq: false,
		description: "Achieve exemplary performance in an existing credit, or implement an innovative strategy not addressed by the rating system.",
		fields: [
			{ key: "strategy_name", label: "Strategy / credit name", type: "data", placeholder: "e.g. Exemplary Energy Performance" },
			{ key: "strategy_type", label: "Type", type: "select", options: ["", "Exemplary Performance", "Pilot Credit", "New Innovation"] },
			{ key: "description", label: "Description of innovative approach", type: "data" },
			{ key: "measurable_outcome", label: "Measurable outcome achieved", type: "data" },
		],
		calc(d) { return d.strategy_name && d.measurable_outcome ? 1 : 0; },
	},
	{
		code: "IN-C1-b", name: "Innovation Strategy 2", category: "IN - Innovation", points: 1, prereq: false,
		description: "A second innovative strategy (up to 5 total innovation points available).",
		fields: [
			{ key: "strategy_name", label: "Strategy / credit name", type: "data" },
			{ key: "strategy_type", label: "Type", type: "select", options: ["", "Exemplary Performance", "Pilot Credit", "New Innovation"] },
			{ key: "description", label: "Description", type: "data" },
			{ key: "measurable_outcome", label: "Measurable outcome", type: "data" },
		],
		calc(d) { return d.strategy_name && d.measurable_outcome ? 1 : 0; },
	},
	{
		code: "IN-C2", name: "Sustainability Professional on Team",
		category: "IN - Innovation", points: 1, prereq: false,
		description: "At least one principal participant is a credentialed sustainability professional (e.g. LEED AP, BREEAM, or equivalent).",
		fields: [
			{ key: "professional_name", label: "Professional name", type: "data" },
			{ key: "credential_type", label: "Credential / certification", type: "data", placeholder: "e.g. LEED AP O+M, BREEAM Assessor" },
			{ key: "credential_active", label: "Credential currently active", type: "check" },
			{ key: "expiry_date", label: "Credential expiry date", type: "date" },
		],
		calc(d) { return d.professional_name && d.credential_type && d.credential_active ? 1 : 0; },
	},
	{
		code: "RP-C1-1", name: "Regional Priority Credit 1", category: "RP - Regional Priority", points: 1, prereq: false,
		description: "Earn a credit identified as a regional priority for your location. Refer to Sustainability Settings for your regional priority list.",
		fields: [
			{ key: "credit_reference", label: "Underlying credit earned", type: "data", placeholder: "e.g. WE-C2, SS-C1" },
			{ key: "regional_reason", label: "Why this is a regional priority", type: "data" },
			{ key: "achieved", label: "Confirmed achieved", type: "check" },
		],
		calc(d) { return d.achieved ? 1 : 0; },
	},
	{
		code: "RP-C1-2", name: "Regional Priority Credit 2", category: "RP - Regional Priority", points: 1, prereq: false,
		description: "A second regional priority credit (up to 4 total RP points available).",
		fields: [
			{ key: "credit_reference", label: "Underlying credit earned", type: "data" },
			{ key: "regional_reason", label: "Why this is a regional priority", type: "data" },
			{ key: "achieved", label: "Confirmed achieved", type: "check" },
		],
		calc(d) { return d.achieved ? 1 : 0; },
	},
	{
		code: "RP-C1-3", name: "Regional Priority Credit 3", category: "RP - Regional Priority", points: 1, prereq: false,
		description: "A third regional priority credit.",
		fields: [
			{ key: "credit_reference", label: "Underlying credit earned", type: "data" },
			{ key: "regional_reason", label: "Why this is a regional priority", type: "data" },
			{ key: "achieved", label: "Confirmed achieved", type: "check" },
		],
		calc(d) { return d.achieved ? 1 : 0; },
	},
];

// Tab metadata: order matters (left → right)
const TABS = [
	{ id: "ss",  label: "Sustainable Sites",       short: "LT & SS", color: "#27ae60", credits: SS_CREDITS },
	{ id: "ea",  label: "Energy & Atmosphere",     short: "EA",      color: "#f39c12", credits: EA_CREDITS },
	{ id: "mr",  label: "Materials & Resources",   short: "MR",      color: "#8d6e63", credits: MR_CREDITS },
	{ id: "ieq", label: "Indoor Environment",      short: "IEQ",     color: "#5c6bc0", credits: IEQ_CREDITS },
	{ id: "add", label: "Innovation & Regional",   short: "IN & RP", color: "#9b59b6", credits: ADD_CREDITS },
];

// ── Page class ────────────────────────────────────────────────────────────────

class LEEDCreditsPage {
	constructor(page) {
		this.page = page;
		this.location = null;
		this.activeTab = "ss";
		this.data = {};
		this._setup_filters();
		this._render_shell();
		frappe.db.get_list("Sustainability Location", { limit: 2, fields: ["name"] }).then((r) => {
			if (r.length === 1) {
				this.location = r[0].name;
				this.location_field.set_value(r[0].name);
				this.load();
			}
		});
	}

	_setup_filters() {
		this.location_field = this.page.add_field({
			fieldtype: "Link", fieldname: "location",
			options: "Sustainability Location", label: __("Location"),
			change: () => {
				this.location = this.location_field.get_value();
				this.location && this.load();
			},
		});
		this.page.add_inner_button(__("View Scorecard"), () => frappe.set_route("sustainability-scorecard"));
		this.page.add_inner_button(__("Sustainability Settings"), () => frappe.set_route("Form", "Sustainability Settings"));
	}

	_render_shell() {
		// Tab bar + body
		this.$wrap = $(`<div style="padding:16px;"></div>`).appendTo(this.page.main);
		this.$tabs = $(`
			<div style="display:flex;gap:0;border-bottom:2px solid var(--border-color);margin-bottom:18px;flex-wrap:wrap;"></div>
		`).appendTo(this.$wrap);

		TABS.forEach((tab) => {
			const $btn = $(`
				<button class="lc-tab" data-tab="${tab.id}" style="
					background:none;border:none;border-bottom:3px solid transparent;
					padding:12px 18px;font-size:14px;font-weight:600;color:var(--text-muted);
					cursor:pointer;display:flex;align-items:center;gap:8px;margin-bottom:-2px;
					transition:color .15s,border-color .15s;">
					<span style="background:${tab.color};color:#fff;border-radius:3px;
						padding:2px 7px;font-size:10px;font-weight:700;letter-spacing:.03em;">${tab.short}</span>
					<span>${__(tab.label)}</span>
					<span class="lc-tab-summary" style="font-size:11px;color:var(--text-muted);font-weight:500;"></span>
				</button>
			`).appendTo(this.$tabs);
			$btn.on("click", () => this._switch_tab(tab.id));
		});

		this.$body = $(`<div></div>`).appendTo(this.$wrap);
		this.$body.html(`<div class="text-muted text-center" style="padding:60px;">${__("Select a location to view credits")}</div>`);
		this._highlight_tab();
	}

	_switch_tab(id) {
		this.activeTab = id;
		this._highlight_tab();
		this._render();
	}

	_highlight_tab() {
		this.$tabs.find(".lc-tab").each((_, el) => {
			const $b = $(el);
			const active = $b.data("tab") === this.activeTab;
			$b.css({
				color: active ? "var(--text-color)" : "var(--text-muted)",
				"border-bottom-color": active ? TABS.find((t) => t.id === this.activeTab).color : "transparent",
			});
		});
	}

	refresh() { if (this.location) this.load(); }

	load() {
		frappe.call({
			method: "sustainability_manager.sustainability_manager.api.get_credits",
			args: { location: this.location },
			callback: (r) => {
				this.data = r.message || {};
				this._update_tab_summaries();
				this._render();
			},
		});
	}

	_update_tab_summaries() {
		TABS.forEach((tab) => {
			const ach = tab.credits.reduce((a, c) => a + (this.data[c.code]?.points_achieved || 0), 0);
			const max = tab.credits.reduce((a, c) => a + c.points, 0);
			const $el = this.$tabs.find(`.lc-tab[data-tab="${tab.id}"] .lc-tab-summary`);
			$el.text(max > 0 ? `${ach}/${max}` : "");
		});
	}

	_render() {
		this.$body.empty();
		const tab = TABS.find((t) => t.id === this.activeTab);
		if (!tab) return;

		// Group credits by sub-category within the tab (e.g. SS tab has LT and SS sub-categories)
		let currentCategory = null;
		tab.credits.forEach((credit) => {
			if (credit.category !== currentCategory) {
				currentCategory = credit.category;
				$(`<h5 style="margin:18px 0 10px;color:var(--text-muted);font-size:13px;
					text-transform:uppercase;letter-spacing:.05em;border-bottom:2px solid ${tab.color}33;
					padding-bottom:6px;">${currentCategory}</h5>`).appendTo(this.$body);
			}
			this._render_card(credit, tab);
		});

		// Tab-level summary footer
		const ach = tab.credits.reduce((a, c) => a + (this.data[c.code]?.points_achieved || 0), 0);
		const max = tab.credits.reduce((a, c) => a + c.points, 0);
		if (max > 0) {
			$(`<div style="background:var(--card-bg);border:1px solid var(--border-color);
				border-radius:8px;padding:14px 18px;margin-top:14px;text-align:right;font-size:14px;">
				${tab.label} total: <strong style="color:${tab.color};">${ach} / ${max} points</strong>
			</div>`).appendTo(this.$body);
		}
	}

	_render_card(credit, tab) {
		const saved = this.data[credit.code] || {};
		const ad = saved.assessment_data || {};
		const pts = saved.points_achieved || 0;
		const status = saved.status || "Not Started";
		const statusColors = {
			Achieved: "#27ae60", "In Progress": "#f39c12",
			"Not Pursuing": "#95a5a6", "Not Started": "#e74c3c",
		};

		const $card = $(`
			<div class="lc-card" data-code="${credit.code}"
				style="background:var(--card-bg);border:1px solid var(--border-color);
				border-radius:8px;margin-bottom:12px;overflow:hidden;">
				<div class="lc-hdr" style="display:flex;justify-content:space-between;align-items:center;
					padding:12px 16px;background:var(--subtle-fg);cursor:pointer;">
					<div style="display:flex;align-items:center;gap:10px;">
						<span style="background:${tab.color};color:#fff;border-radius:4px;
							padding:2px 8px;font-size:11px;font-weight:700;">${credit.code}</span>
						<span style="font-weight:600;font-size:14px;">${credit.name}</span>
						${credit.prereq ? '<span style="background:#6c757d;color:#fff;border-radius:4px;padding:1px 6px;font-size:10px;">PREREQ</span>' : ""}
					</div>
					<div style="display:flex;align-items:center;gap:8px;">
						${!credit.prereq
							? `<span class="lc-pts" style="background:${statusColors[status]};color:#fff;border-radius:12px;padding:2px 10px;font-size:12px;font-weight:600;">${pts} / ${credit.points} pts</span>`
							: `<span style="color:${saved.prerequisite_met ? "#27ae60" : "#e74c3c"};font-weight:700;">${saved.prerequisite_met ? "✔ Met" : "✗ Not Met"}</span>`}
						<span class="lc-chev" style="color:var(--text-muted);">▾</span>
					</div>
				</div>
				<div class="lc-bdy" style="max-height:0;overflow:hidden;transition:max-height .3s;">
					<div style="padding:14px 18px 16px;">
						<p style="color:var(--text-muted);font-size:13px;margin-bottom:14px;">${credit.description}</p>
						<div class="lc-flds" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-bottom:14px;"></div>
						${credit.calcNote ? `<div class="lc-note" style="background:#fef9e7;border-radius:6px;padding:8px 12px;font-size:12px;color:#7d6608;margin-bottom:12px;"></div>` : ""}
						<div style="display:flex;gap:10px;align-items:flex-start;">
							<div style="flex:1;">
								<label style="font-size:12px;color:var(--text-muted);font-weight:600;">Evidence Notes</label>
								<textarea class="lc-ev" rows="2"
									style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;resize:vertical;background:var(--control-bg);color:var(--text-color);"
									placeholder="${__("Notes, document references…")}"></textarea>
							</div>
							<div style="display:flex;flex-direction:column;gap:6px;padding-top:18px;">
								<button class="btn btn-sm btn-primary lc-save">${__("Save")}</button>
								<a class="lc-form-link" style="font-size:11px;color:#3498db;text-align:center;cursor:pointer;">${__("Open form →")}</a>
							</div>
						</div>
					</div>
				</div>
			</div>
		`).appendTo(this.$body);

		$card.find(".lc-hdr").on("click", () => {
			const $b = $card.find(".lc-bdy");
			const open = $b.css("max-height") !== "0px";
			$b.css("max-height", open ? "0px" : "900px");
			$card.find(".lc-chev").text(open ? "▾" : "▴");
		});

		const fieldValues = {};
		const $flds = $card.find(".lc-flds");

		credit.fields.forEach((f) => {
			const val = ad[f.key] !== undefined ? ad[f.key] : "";
			const $w = $(`<div><label style="font-size:12px;color:var(--text-muted);font-weight:600;display:block;margin-bottom:4px;">${f.label}</label></div>`);
			let $i;
			if (f.type === "check") {
				$i = $(`<input type="checkbox" style="width:18px;height:18px;cursor:pointer;">`);
				$i.prop("checked", !!val);
			} else if (f.type === "select") {
				$i = $(`<select style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);">`);
				(f.options || []).forEach((o) => $i.append(`<option value="${o}" ${val == o ? "selected" : ""}>${o}</option>`));
			} else if (f.type === "date") {
				$i = $(`<input type="date" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);" value="${val}">`);
			} else {
				$i = $(`<input type="${["float", "int"].includes(f.type) ? "number" : "text"}"
					style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;font-size:13px;background:var(--control-bg);color:var(--text-color);"
					value="${val}" placeholder="${f.placeholder || ""}" ${f.type === "float" ? 'step="0.01"' : ""}>`);
			}
			fieldValues[f.key] = $i;
			$w.append($i);
			$flds.append($w);

			$i.on("change input", () => {
				if (credit.calcNote) {
					$card.find(".lc-note").text(credit.calcNote(this._collect_vals(credit.fields, fieldValues)));
				}
				if (credit.calc && !credit.prereq) {
					const newPts = credit.calc(this._collect_vals(credit.fields, fieldValues));
					$card.find(".lc-pts").text(`${newPts} / ${credit.points} pts`);
				}
			});
		});

		$card.find(".lc-ev").val(saved.evidence_notes || "");
		if (credit.calcNote) $card.find(".lc-note").text(credit.calcNote(ad));

		$card.find(".lc-save").on("click", () => {
			const vals = this._collect_vals(credit.fields, fieldValues);
			const newPts = credit.calc ? credit.calc(vals) : 0;
			const prereqMet = credit.prereq ? (vals[credit.fields[0]?.key] ? 1 : 0) : 0;
			this._save(credit, vals, newPts, prereqMet, $card.find(".lc-ev").val(), $card, tab);
		});

		$card.find(".lc-form-link").on("click", () => {
			saved.name
				? frappe.set_route("Form", "Sustainability Credit", saved.name)
				: frappe.msgprint(__("Save first to open the full form."));
		});
	}

	_collect_vals(fields, fieldValues) {
		const v = {};
		fields.forEach((f) => {
			const $i = fieldValues[f.key];
			if (!$i) return;
			if (f.type === "check") v[f.key] = $i.prop("checked") ? 1 : 0;
			else if (f.type === "float") v[f.key] = parseFloat($i.val()) || 0;
			else if (f.type === "int") v[f.key] = parseInt($i.val()) || 0;
			else v[f.key] = $i.val();
		});
		return v;
	}

	_save(credit, vals, pts, prereqMet, evidence, $card, tab) {
		const $btn = $card.find(".lc-save").text(__("Saving…")).prop("disabled", true);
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
					this.data[credit.code] = Object.assign(this.data[credit.code] || {}, {
						name: r.message.name,
						assessment_data: vals,
						points_achieved: pts,
					});
					this._update_tab_summaries();
					frappe.show_alert({ message: __("{0} saved", [credit.name]), indicator: "green" });
				}
			},
			error: () => $btn.text(__("Save")).prop("disabled", false),
		});
	}
}
