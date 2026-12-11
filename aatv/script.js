/* AATV project page: BOM totals, filters, nav highlighting, placeholder counter. */
(function () {
	"use strict";

	const money = (n) =>
		"$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	const SOURCE_LABEL = { purchased: "Purchased", owned: "Owned", stock: "Lab stock", tbd: "TBD" };

	/* ------------------------------------------------------------------ BOM */
	const table = document.getElementById("bom-table");
	const totals = { purchased: 0, free: 0, count: 0, missing: 0 };

	if (table) {
		table.querySelectorAll("tbody").forEach((tbody) => {
			let groupTotal = 0;
			const rows = [...tbody.querySelectorAll("tr")];

			rows.forEach((tr) => {
				const d = tr.dataset;
				const source = d.source || "tbd";
				const qtyKnown = d.qty !== undefined && d.qty !== "";
				const qty = qtyKnown ? parseFloat(d.qty) : 0;
				const paid = source === "purchased";
				const unitStr = paid ? d.unit : d.est;
				const unitKnown = unitStr !== undefined && unitStr !== "";
				const unit = unitKnown ? parseFloat(unitStr) : 0;
				const line = unit * qty;
				const needs = !qtyKnown || !unitKnown;

				totals.count++;
				if (needs) totals.missing++;
				if (paid) totals.purchased += line;
				else totals.free += line;
				groupTotal += line;
				tr.dataset.needs = needs ? "1" : "0";

				// Build the computed cells and insert them after the description column.
				const qtyTd = cell("num", qtyKnown ? String(qty) : '<span class="missing">qty?</span>');
				const unitTd = cell(
					"num",
					!unitKnown
						? '<span class="missing">est. needed</span>'
						: paid
						? money(unit)
						: '<span class="est">est. ' + money(unit) + "</span>"
				);
				const lineTd = cell(
					"num",
					needs ? "—" : paid ? money(line) : '<span class="est">' + money(line) + "</span>"
				);
				const srcTd = cell("", '<span class="src ' + source + '">' + (SOURCE_LABEL[source] || source) + "</span>");

				const desc = tr.children[1];
				desc.after(qtyTd, unitTd, lineTd, srcTd);

				if (d.flag) {
					const f = document.createElement("span");
					f.className = "flag";
					f.textContent = d.flag;
					tr.children[0].appendChild(f);
				}
			});

			// Group header row with subtotal
			const g = document.createElement("tr");
			g.className = "group";
			g.innerHTML =
				'<td colspan="8">' + tbody.dataset.group + "<span>" + rows.length + " items · " + money(groupTotal) + "</span></td>";
			tbody.prepend(g);
		});

		const replication = totals.purchased + totals.free;
		const replicationNote = totals.missing
			? totals.missing + " item" + (totals.missing > 1 ? "s" : "") + " still need a cost estimate"
			: "Includes estimates for free parts";

		const budgetEl = document.getElementById("budget");
		const budget = budgetEl ? parseFloat(budgetEl.dataset.budget) || 0 : 0;

		bind("purchased", money(totals.purchased));
		bind("free", money(totals.free));
		bind("replication", (totals.missing ? "≥ " : "") + money(replication));
		bind("replication-note", replicationNote);
		bind("count", String(totals.count));
		bind("missing-note", totals.missing ? totals.missing + " need estimates" : "All costed");
		bind("budget", money(budget));

		if (budgetEl && budget) {
			const pct = (totals.purchased / budget) * 100;
			const meter = budgetEl.querySelector(".meter");
			const bar = meter.querySelector("span");
			const note = budgetEl.querySelector(".budget-note");
			meter.classList.toggle("over", pct > 100);
			requestAnimationFrame(() => (bar.style.width = Math.min(pct, 100) + "%"));
			note.textContent =
				pct > 100
					? "Over budget by " + money(totals.purchased - budget) + ". Check items not in the final build."
					: "";
		}

		// Chip counts
		const allRows = [...table.querySelectorAll("tbody tr:not(.group)")];
		const counts = {
			all: allRows.length,
			purchased: allRows.filter((r) => r.dataset.source === "purchased").length,
			owned: allRows.filter((r) => r.dataset.source === "owned").length,
			stock: allRows.filter((r) => r.dataset.source === "stock").length,
			needs: allRows.filter((r) => r.dataset.needs === "1").length,
		};

		const chips = document.querySelectorAll(".chip");
		const search = document.querySelector(".bom-search");
		let active = "all";

		chips.forEach((c) => {
			const n = counts[c.dataset.filter];
			if (n !== undefined) c.insertAdjacentHTML("beforeend", '<span class="n">' + n + "</span>");
			c.addEventListener("click", () => {
				active = c.dataset.filter;
				chips.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
				applyFilter();
			});
		});
		if (search) search.addEventListener("input", applyFilter);

		function applyFilter() {
			const q = (search ? search.value : "").trim().toLowerCase();
			table.querySelectorAll("tbody").forEach((tbody) => {
				let visible = 0;
				tbody.querySelectorAll("tr:not(.group)").forEach((tr) => {
					const matchFilter =
						active === "all" ||
						(active === "needs" ? tr.dataset.needs === "1" : tr.dataset.source === active);
					const matchSearch = !q || tr.textContent.toLowerCase().includes(q);
					const show = matchFilter && matchSearch;
					tr.hidden = !show;
					if (show) visible++;
				});
				tbody.hidden = visible === 0;
			});
		}
	}

	function cell(cls, html) {
		const td = document.createElement("td");
		if (cls) td.className = cls;
		td.innerHTML = html;
		return td;
	}

	function bind(key, text) {
		document.querySelectorAll('[data-bind="' + key + '"]').forEach((el) => (el.textContent = text));
	}

	/* ------------------------------------------------------- Nav highlight */
	const navBar = document.querySelector(".nav-links");
	const links = [...document.querySelectorAll(".nav-links a")];
	const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
	if ("IntersectionObserver" in window && sections.length) {
		const navObs = new IntersectionObserver(
			(entries) => {
				entries.forEach((e) => {
					if (!e.isIntersecting) return;
					links.forEach((a) => {
						const on = a.getAttribute("href") === "#" + e.target.id;
						a.classList.toggle("active", on);
						// On narrow screens the link bar scrolls sideways: keep the active
						// link visible by moving only that bar, never the page itself.
						if (on && navBar.scrollWidth > navBar.clientWidth) {
							navBar.scrollLeft = a.offsetLeft - navBar.clientWidth / 2 + a.offsetWidth / 2;
						}
					});
				});
			},
			{ rootMargin: "-45% 0px -50% 0px" }
		);
		sections.forEach((s) => navObs.observe(s));
	}

	/* --------------------------------------------------------- Reveal on scroll */
	const reveals = document.querySelectorAll(".reveal");
	if ("IntersectionObserver" in window) {
		const revObs = new IntersectionObserver(
			(entries) => {
				entries.forEach((e) => {
					if (e.isIntersecting) {
						e.target.classList.add("in");
						revObs.unobserve(e.target);
					}
				});
			},
			{ threshold: 0.08 }
		);
		reveals.forEach((el) => revObs.observe(el));
	} else {
		reveals.forEach((el) => el.classList.add("in"));
	}

	/* ---------------------------------------------- Placeholder counter
	   Counts every .ph / .media-ph left on the page. Click to jump to the next.
	   Disappears automatically once everything has been replaced. */
	const badge = document.querySelector(".todo-badge");
	const todos = [...document.querySelectorAll(".ph, .media-ph")];
	if (badge && todos.length) {
		let i = 0;
		badge.hidden = false;
		badge.textContent = todos.length + " placeholders left →";
		badge.addEventListener("click", () => {
			const el = todos[i % todos.length];
			el.closest(".reveal")?.classList.add("in");
			el.scrollIntoView({ behavior: "smooth", block: "center" });
			el.animate?.([{ outlineColor: "#661f27", outline: "3px solid #661f27" }, { outline: "3px solid transparent" }], {
				duration: 1400,
			});
			i++;
		});
	}
})();
