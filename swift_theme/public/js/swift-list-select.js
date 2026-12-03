/* Swift Theme — a list keeps its column titles while rows are ticked.

   Frappe's list view swaps its whole title row for one line, "1 items
   selected", as soon as one row is ticked (on_row_checked in list_view.js,
   the same in 16.33 and 16.60): the titles of every column go until the last
   tick is cleared, so a reader picking orders no longer sees which column is
   which.

   After Frappe's own code has run, the title row is shown again and the
   "selected" line hidden. The count moves to the pill beside the page title
   ("Order  1 items selected"), in Frappe's own words so its Arabic comes with
   it; the title row's right end has no room for it, being as wide as each
   row's. The Select All box in the title row is ticked when every row is, as
   the hidden line's box was.

   Two seams are wrapped: on_row_checked (a tick) and toggle_actions_menu_button
   (also called when the rows are redrawn, which drops the ticks). The pill is
   cleared only when this code set it: the Report and Kanban views use it for
   "Not Saved". The header is looked up afresh each time: Frappe keeps the
   first one it found, and that one is gone once a column change redraws it. */

frappe.provide("frappe.swift");

(function () {
	function set_pill(list, text) {
		const page = list.page;
		if (!page || !page.indicator || !page.set_indicator) return;
		const shown = page.indicator.hasClass("hide") ? "" : page.indicator.text().trim();
		const ours = list.__swiftPill && shown === list.__swiftPill;
		if (text) {
			if (shown && !ours) return; // someone else's pill
			page.set_indicator(text, "blue");
			list.__swiftPill = page.indicator.text().trim();
		} else {
			if (ours) page.clear_indicator();
			list.__swiftPill = null;
		}
	}

	function keep_titles(list) {
		const $head = list.$result && list.$result.find(".list-row-head");
		if (!$head || !$head.length) return; // the Report and Kanban views have none
		const $titles = $head.find(".list-header-subject");
		if (!$titles.length) return;

		const ticked = list.$result.find(".list-row-checkbox:checked").length;
		if (!ticked) {
			set_pill(list, "");
			return;
		}

		$titles.show();
		$head.find(".checkbox-actions").hide();
		$titles
			.find(".list-check-all")
			.prop("checked", ticked === ((list.data && list.data.length) || 0));
		set_pill(list, __("{0} items selected", [ticked]));
	}

	function after(List, name) {
		const own = List.prototype[name];
		List.prototype[name] = function () {
			const result = own.apply(this, arguments);
			try {
				keep_titles(this);
			} catch (e) {
				console.warn("swift_theme: list titles", e);
			}
			return result;
		};
	}

	function patch() {
		const List = frappe.views && frappe.views.ListView;
		if (!List || List.prototype.__swiftKeepsTitles) return false;
		List.prototype.__swiftKeepsTitles = true;
		after(List, "on_row_checked");
		after(List, "toggle_actions_menu_button");
		return true;
	}

	// The list views are in Frappe's list bundle; wait for it if it is late.
	if (!patch()) {
		let tries = 40;
		const timer = setInterval(() => {
			if (patch() || --tries <= 0) clearInterval(timer);
		}, 500);
	}
})();
