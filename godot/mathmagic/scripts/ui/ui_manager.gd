class_name UIManager
extends CanvasLayer
## Every 2D thing on screen: the in-level HUD, short messages, the intro card, the math dialog, the pause
## menu, the level-complete card and the menu screens. It shows what it is told and reports button presses
## as signals; the flow between screens is Main's job.

signal play_pressed
signal level_chosen(index: int)
signal resume_pressed
signal restart_pressed
signal map_pressed
signal menu_pressed
signal next_pressed
signal intro_closed
signal outfit_tried(worn: Dictionary)   # the shop shows this on the hero behind the menu
signal pause_pressed

var root: Control
var dialog: ChallengeDialog
var hud: Control
var _objective: Label
var _level_title: Label
var _stones: Label
var _gems: Label
var _toast: Label
var _toast_tween: Tween
var _boss_box: VBoxContainer
var _boss_bar: ProgressBar
var _boss_phase: Label
var _hearts: HBoxContainer
var _screen: Control           # the open overlay (intro, pause, result, title, map, settings)


func _ready() -> void:
	layer = 10
	process_mode = Node.PROCESS_MODE_ALWAYS
	root = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	apply_theme()
	ProgressManager.settings_changed.connect(apply_theme)
	_build_hud()
	dialog = ChallengeDialog.new()
	root.add_child(dialog)


func apply_theme() -> void:
	root.theme = UiTheme.make(ProgressManager.settings.get("large_text", false))


# --- HUD ------------------------------------------------------------------------------------------------------

func _build_hud() -> void:
	hud = Control.new()
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.visible = false
	root.add_child(hud)
	var left := _pill()
	left.position = Vector2(16, 14)
	hud.add_child(left)
	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 0)
	left.add_child(lv)
	_level_title = UiTheme.label("", "Small", HORIZONTAL_ALIGNMENT_LEFT)
	_level_title.autowrap_mode = TextServer.AUTOWRAP_OFF
	lv.add_child(_level_title)
	_objective = UiTheme.label("", "", HORIZONTAL_ALIGNMENT_LEFT)
	_objective.autowrap_mode = TextServer.AUTOWRAP_OFF
	lv.add_child(_objective)

	var right := HBoxContainer.new()
	right.add_theme_constant_override("separation", 10)
	right.anchor_left = 1.0
	right.anchor_right = 1.0
	right.offset_right = -16
	right.offset_top = 14
	right.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	hud.add_child(right)
	var sp := _pill()
	_stones = UiTheme.label("● 0", "Big")
	_stones.add_theme_color_override("font_color", Art.STONE_COLOR.darkened(0.15))
	_stones.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	_stones.autowrap_mode = TextServer.AUTOWRAP_OFF
	sp.add_child(_stones)
	right.add_child(sp)
	var gp := _pill()
	_gems = UiTheme.label("◆ 0/3", "Big")
	_gems.add_theme_color_override("font_color", Color("#e0459b"))
	_gems.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	_gems.autowrap_mode = TextServer.AUTOWRAP_OFF
	gp.add_child(_gems)
	right.add_child(gp)
	var pause := UiTheme.button("", "", "pause")
	pause.custom_minimum_size = Vector2(70, 64)
	pause.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pause.expand_icon = true
	pause.pressed.connect(func(): pause_pressed.emit())
	right.add_child(pause)

	_toast = UiTheme.label("", "Big")
	_toast.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_toast.autowrap_mode = TextServer.AUTOWRAP_OFF
	_toast.offset_top = 200
	_toast.offset_left = -500
	_toast.offset_right = 500
	_toast.add_theme_color_override("font_color", Color.WHITE)
	_toast.add_theme_color_override("font_outline_color", Color("#1d3557"))
	_toast.add_theme_constant_override("outline_size", 12)
	_toast.modulate.a = 0.0
	hud.add_child(_toast)

	_boss_box = VBoxContainer.new()
	_boss_box.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_boss_box.offset_top = 92  # under the objective, so neither covers the other
	_boss_box.offset_left = -220
	_boss_box.offset_right = 220
	_boss_box.visible = false
	hud.add_child(_boss_box)
	_boss_phase = UiTheme.label("", "")
	_boss_phase.add_theme_color_override("font_color", Color.WHITE)
	_boss_phase.add_theme_color_override("font_outline_color", Color("#1d3557"))
	_boss_phase.add_theme_constant_override("outline_size", 10)
	_boss_box.add_child(_boss_phase)
	_boss_bar = ProgressBar.new()
	_boss_bar.custom_minimum_size = Vector2(440, 30)
	_boss_bar.show_percentage = false
	_boss_bar.max_value = 3
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(1, 1, 1, 0.85)
	bg.set_corner_radius_all(14)
	bg.set_border_width_all(3)
	bg.border_color = Color("#5a4b8a")
	var fill := StyleBoxFlat.new()
	fill.bg_color = Color("#9d7bff")
	fill.set_corner_radius_all(14)
	_boss_bar.add_theme_stylebox_override("background", bg)
	_boss_bar.add_theme_stylebox_override("fill", fill)
	_boss_box.add_child(_boss_bar)
	_hearts = HBoxContainer.new()
	_hearts.alignment = BoxContainer.ALIGNMENT_CENTER
	_hearts.add_theme_constant_override("separation", 6)
	for i in 3:
		var h := TextureRect.new()
		h.texture = UiTheme.icon("heart")
		h.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		h.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		h.custom_minimum_size = Vector2(44, 44)
		_hearts.add_child(h)
	_boss_box.add_child(_hearts)


func _pill() -> PanelContainer:
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(1, 1, 1, 0.88)
	sb.set_corner_radius_all(18)
	sb.content_margin_left = 16
	sb.content_margin_right = 16
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	p.add_theme_stylebox_override("panel", sb)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p


func show_hud(level: Level) -> void:
	hud.visible = true
	_level_title.text = tr(LevelCatalog.get_level(level.level_index).title)
	set_stones(level.stones)
	set_gems(level.gems_found())
	_boss_box.visible = false
	level.stones_changed.connect(set_stones)
	level.gems_changed.connect(set_gems)
	level.objective_changed.connect(set_objective)
	level.message.connect(toast)
	set_objective(level.objective())
	var boss: StoneGuardian = level.find_children("*", "StoneGuardian", true, false).front() if level.find_children("*", "StoneGuardian", true, false).size() > 0 else null
	if boss:
		var refresh := func(_a = null, _b = null):
			show_boss(boss.phase_text(boss.phase), boss.phase, level.hearts)
			set_objective(level.objective())
		boss.changed.connect(refresh)
		level.hearts_changed.connect(refresh)


func hide_hud() -> void:
	hud.visible = false


func set_stones(n: int) -> void:
	_stones.text = "● %d" % n
	_bump(_stones)


func set_gems(n: int) -> void:
	_gems.text = "◆ %d/%d" % [n, ProgressManager.GEMS_PER_LEVEL]
	_bump(_gems)


func set_objective(text: String) -> void:
	_objective.text = tr(text)


func _bump(c: Control) -> void:
	c.pivot_offset = c.size / 2.0
	var tw := c.create_tween()
	tw.tween_property(c, "scale", Vector2.ONE * 1.2, 0.08)
	tw.tween_property(c, "scale", Vector2.ONE, 0.12)


## A short message in the middle of the screen that fades by itself.
func toast(text: String) -> void:
	_toast.text = tr(text)
	if _toast_tween:
		_toast_tween.kill()
	_toast_tween = create_tween()
	_toast_tween.tween_property(_toast, "modulate:a", 1.0, 0.15)
	_toast_tween.tween_interval(2.2)
	_toast_tween.tween_property(_toast, "modulate:a", 0.0, 0.4)


func show_boss(phase_text: String, progress: int, hearts: int) -> void:
	_boss_box.visible = true
	_boss_phase.text = tr(phase_text)
	_boss_bar.value = 3 - progress
	for i in _hearts.get_child_count():
		# a full heart is red; a lost one stays as a pale ghost, so the child sees how many there were
		(_hearts.get_child(i) as CanvasItem).modulate = Color("#ff4d6d") if i < hearts else Color(0.75, 0.78, 0.85, 0.6)


# --- overlays -------------------------------------------------------------------------------------------------

## Replaces the current overlay with a new centered card (or a full screen control).
func _open(c: Control) -> void:
	close_screen()
	_screen = c
	root.add_child(c)
	root.move_child(c, root.get_child_count() - 1)
	var first := _first_button(c)
	if first:
		first.grab_focus.call_deferred()


func close_screen() -> void:
	if _screen and is_instance_valid(_screen):
		_screen.queue_free()
	_screen = null


func has_screen() -> bool:
	return _screen != null and is_instance_valid(_screen)


func _first_button(n: Node) -> Button:
	for c in n.get_children():
		if c is Button and c.visible:
			return c
		var b := _first_button(c)
		if b:
			return b
	return null


## A dimmed backdrop with a card in the middle; returns the card's VBox to fill.
func _card(dim := true) -> Array:
	var shade := ColorRect.new()
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.color = Color(0.05, 0.1, 0.2, 0.45) if dim else Color(0, 0, 0, 0)
	shade.mouse_filter = Control.MOUSE_FILTER_STOP
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.add_child(center)
	var card := PanelContainer.new()
	card.theme_type_variation = "Card"
	card.custom_minimum_size.x = 560
	center.add_child(card)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 16)
	card.add_child(v)
	card.scale = Vector2.ONE * 0.9
	card.pivot_offset = Vector2(280, 150)
	card.create_tween().tween_property(card, "scale", Vector2.ONE, 0.2).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	return [shade, v]


func show_intro(level: Level) -> void:
	var c := _card()
	var v: VBoxContainer = c[1]
	var info: Dictionary = LevelCatalog.get_level(level.level_index)
	v.add_child(UiTheme.label(tr("Level %d") % (level.level_index + 1), "Small"))
	v.add_child(UiTheme.label(info.title, "Title"))
	for line in level.intro:
		v.add_child(UiTheme.label(line, "Big"))
	var go := UiTheme.button("Let's go!", "PrimaryButton", "play")
	go.pressed.connect(func():
		close_screen()
		intro_closed.emit())
	v.add_child(go)
	_open(c[0])


func show_pause() -> void:
	var c := _card()
	var v: VBoxContainer = c[1]
	v.add_child(UiTheme.label("Paused", "Title"))
	var b1 := UiTheme.button("Keep playing", "PrimaryButton", "play")
	b1.pressed.connect(func(): resume_pressed.emit())
	v.add_child(b1)
	var b2 := UiTheme.button("Start the level again", "", "restart")
	b2.pressed.connect(func(): restart_pressed.emit())
	v.add_child(b2)
	var b3 := UiTheme.button("Island map", "", "map")
	b3.pressed.connect(func(): map_pressed.emit())
	v.add_child(b3)
	var b4 := UiTheme.button("Settings", "", "settings")
	b4.pressed.connect(func(): show_settings(true))
	v.add_child(b4)
	_open(c[0])


func show_result(level: Level) -> void:
	var c := _card()
	var v: VBoxContainer = c[1]
	var last := LevelCatalog.is_last_of_world(level.level_index)  # the island's boss
	v.add_child(UiTheme.label("You saved the island!" if last else "Level complete!", "Title"))
	var earned := level.stars()
	var row := UiTheme.stars(earned, 104)
	v.add_child(row)
	for i in earned:  # the gold ones pop in one after another
		var star: Control = row.get_child(i)
		star.pivot_offset = Vector2(52, 52)
		star.scale = Vector2.ZERO
		star.create_tween().tween_property(star, "scale", Vector2.ONE, 0.45).set_delay(0.15 + i * 0.25) \
			.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	var g := level.gems_found()
	v.add_child(UiTheme.label(tr("Magic gems found: %d of %d") % [g, ProgressManager.GEMS_PER_LEVEL], "Big"))
	if earned < ProgressManager.MAX_STARS:
		v.add_child(UiTheme.label("Answer every question on the first try to get three stars.", "Small"))
	elif g < ProgressManager.GEMS_PER_LEVEL:
		v.add_child(UiTheme.label("Some gems are still hiding. You can come back for them!", "Small"))
	var next := level.level_index + 1  # after an island's boss the next level, if there is one, is on another island
	var sail := last and next < LevelCatalog.count() and ProgressManager.is_unlocked(next)
	if not last or sail:
		var n := UiTheme.button("Sail to the next island" if sail else "Next level", "PrimaryButton", "play")
		n.pressed.connect(func(): next_pressed.emit())
		v.add_child(n)
	var m := UiTheme.button("Island map", "PrimaryButton" if last and not sail else "", "map")
	m.pressed.connect(func(): map_pressed.emit())
	if earned < ProgressManager.MAX_STARS or g < ProgressManager.GEMS_PER_LEVEL:  # something is left to come back for
		var again := UiTheme.button("Play again", "", "restart")
		again.pressed.connect(func(): restart_pressed.emit())
		v.add_child(_pair(again, m))
	else:
		v.add_child(m)
	_open(c[0])


## Two buttons side by side, each half of the card.
func _pair(a: Button, b: Button) -> HBoxContainer:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	for x in [a, b]:
		x.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(x)
	return row


# --- menu screens ---------------------------------------------------------------------------------------------

func show_title() -> void:
	hide_hud()
	var c := _card(false)
	var v: VBoxContainer = c[1]
	var t := UiTheme.label("MathMagic", "Title")
	t.add_theme_font_size_override("font_size", 84)
	t.add_theme_color_override("font_color", Color("#6a4cff"))
	v.add_child(t)
	v.add_child(UiTheme.label(LevelCatalog.world_of(ProgressManager.next_level()).title, "Big"))  # the island the child is on
	var play := UiTheme.button("Play", "PrimaryButton", "play")
	play.custom_minimum_size.y = 90
	play.pressed.connect(func(): play_pressed.emit())
	v.add_child(play)
	var levels := UiTheme.button("Island map", "", "map")
	levels.pressed.connect(func(): map_pressed.emit())
	v.add_child(levels)
	var hero := UiTheme.button("", "", "hero")
	hero.text = tr("Hero: %s") % tr(Art.hero_info(ProgressManager.settings.get("hero", "mage")).name)
	hero.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	hero.pressed.connect(show_heroes)
	v.add_child(hero)
	var settings := UiTheme.button("Settings", "", "settings")
	settings.pressed.connect(func(): show_settings(false))
	var shop := UiTheme.button("", "", "shop")
	shop.text = "%s  ◆ %d" % [tr("Shop"), ProgressManager.gems_to_spend()]
	shop.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	shop.pressed.connect(func(): show_shop())
	v.add_child(_pair(shop, settings))
	_open(c[0])


## The island map: one column per island (the canvas is never narrower than 1280, whatever the window), and it
## scrolls when big text makes it taller than the screen. An island that is still closed shows its levels locked
## and says how to open it.
func show_map() -> void:
	hide_hud()
	var c := _card(false)
	var v: VBoxContainer = c[1]
	var screen := get_viewport().get_visible_rect().size
	v.get_parent().custom_minimum_size.x = 1120
	v.add_child(UiTheme.label("Island map", "Title"))
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.follow_focus = true
	v.add_child(scroll)
	var islands := HBoxContainer.new()
	islands.add_theme_constant_override("separation", 28)
	islands.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(islands)
	var column: VBoxContainer
	for row in ProgressManager.map_rows():
		if row.kind == "world":
			column = VBoxContainer.new()
			column.add_theme_constant_override("separation", 8)
			column.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			islands.add_child(column)
			var head := UiTheme.label(row.title, "Big")
			head.add_theme_color_override("font_color", Color("#6a4cff") if row.open else Color("#9aa3b2"))
			column.add_child(head)
			if not row.open and row.locked != "":
				column.add_child(UiTheme.label(row.locked, "Small"))
			continue
		var line := HBoxContainer.new()
		line.add_theme_constant_override("separation", 10)
		var b := UiTheme.button("", "PrimaryButton" if row.open and not row.completed else "")
		b.text = "%d. %s" % [row.index + 1, tr(row.title) if row.open else tr("Locked")]
		b.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
		b.disabled = not row.open
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.clip_text = true
		var idx: int = row.index
		b.pressed.connect(func(): level_chosen.emit(idx))
		line.add_child(b)
		if not row.open:
			b.icon = UiTheme.icon("locked")
		var result := VBoxContainer.new()  # the best stars over the gems found
		result.add_theme_constant_override("separation", -4)
		result.alignment = BoxContainer.ALIGNMENT_CENTER
		result.modulate.a = 1.0 if row.open else 0.0
		result.add_child(UiTheme.stars(row.stars, 30))
		line.add_child(result)
		var status := UiTheme.label("", "")
		status.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
		status.autowrap_mode = TextServer.AUTOWRAP_OFF
		status.custom_minimum_size.x = 96
		status.text = "◆ %d/3" % row.gems
		status.add_theme_color_override("font_color", Color("#e0459b"))
		result.add_child(status)
		column.add_child(line)
	var back := UiTheme.button("Back", "", "back")
	back.pressed.connect(func(): menu_pressed.emit())
	v.add_child(back)
	_open(c[0])
	# as tall as its islands, but never taller than the screen leaves room for (title, Back and the card's edges)
	for i in 2:  # wrapped lines know their height only once they have a width
		await get_tree().process_frame
	if is_instance_valid(scroll):
		scroll.custom_minimum_size.y = minf(maxf(islands.size.y, islands.get_combined_minimum_size().y) + 4.0, maxf(200.0, screen.y - 250.0))


## Choose your hero: a strip along the bottom, so the hero in the 3D picture above changes as you pick.
func show_heroes() -> void:
	var shade := Control.new()
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var card := PanelContainer.new()
	card.theme_type_variation = "Card"
	card.anchor_left = 0.0
	card.anchor_right = 1.0
	card.anchor_top = 1.0
	card.anchor_bottom = 1.0
	card.offset_left = 24
	card.offset_right = -24
	card.offset_bottom = -16
	card.grow_vertical = Control.GROW_DIRECTION_BEGIN
	shade.add_child(card)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	card.add_child(v)
	v.add_child(UiTheme.label("Choose your hero", "Big"))
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 10)
	v.add_child(grid)
	var current: String = ProgressManager.settings.get("hero", "mage")
	var chosen: Button
	for h in Art.HEROES:
		var b := UiTheme.button(h.name, "PrimaryButton" if h.id == current else "")
		if h.id == current:
			chosen = b
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var id: String = h.id
		b.pressed.connect(func():
			ProgressManager.set_setting("hero", id)
			Sfx.play("collect")
			show_heroes())
		grid.add_child(b)
	var back := UiTheme.button("Back", "PrimaryButton", "back")
	back.pressed.connect(show_title)
	v.add_child(back)
	_open(shade)
	if chosen:
		chosen.grab_focus.call_deferred()  # after _open's own focus, so the chosen hero has it


## The shop: everything the gems buy, one column per kind, beside the hero in the 3D picture. A press on something
## new tries it on at once; it is bought only with the button below. A press on something owned puts it on or off.
func show_shop(trying := "") -> void:
	var shade := Control.new()
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var center := VBoxContainer.new()  # right of the hero, in the middle of the height
	center.anchor_left = 1.0
	center.anchor_right = 1.0
	center.anchor_bottom = 1.0
	center.offset_right = -24
	center.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	center.alignment = BoxContainer.ALIGNMENT_CENTER
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	shade.add_child(center)
	var card := PanelContainer.new()
	card.theme_type_variation = "Card"
	card.custom_minimum_size.x = 850
	center.add_child(card)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	card.add_child(v)
	var head := HBoxContainer.new()
	v.add_child(head)
	var title := UiTheme.label("Shop", "Title", HORIZONTAL_ALIGNMENT_LEFT)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	var purse := UiTheme.label("◆ %d" % ProgressManager.gems_to_spend(), "Big")
	purse.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	purse.autowrap_mode = TextServer.AUTOWRAP_OFF
	purse.add_theme_color_override("font_color", Color("#e0459b"))
	head.add_child(purse)
	var columns := HBoxContainer.new()
	columns.add_theme_constant_override("separation", 14)
	v.add_child(columns)
	var focus: Button
	for slot in ShopCatalog.SLOTS:
		var col := VBoxContainer.new()
		col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		col.custom_minimum_size.x = 250
		col.add_theme_constant_override("separation", 10)
		columns.add_child(col)
		col.add_child(UiTheme.label(slot.title))
		for item in ShopCatalog.items_of(slot.id):
			var has: bool = ProgressManager.owned.has(item.id)
			var on: bool = ProgressManager.is_worn(item.id)
			var b := UiTheme.button("", "PrimaryButton" if on else "")
			b.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
			b.text = "%s\n%s" % [tr(item.name), (tr("With you") if on else tr("Yours")) if has else "◆ %d" % item.price]
			b.add_theme_font_size_override("font_size", int(root.theme.get_font_size("font_size", "Button") * 0.8))
			b.set_meta("item", item.id)
			if item.id == trying:
				if not on:  # a worn one stays green: its text is white
					b.add_theme_stylebox_override("normal", root.theme.get_stylebox("hover", "Button"))
				focus = b
			var id: String = item.id
			b.pressed.connect(func():
				if ProgressManager.owned.has(id):
					ProgressManager.toggle_worn(id)
				show_shop(id))
			col.add_child(b)
	var wanted := ShopCatalog.item(trying)
	var deal := not wanted.is_empty() and not ProgressManager.owned.has(trying)
	var hint := UiTheme.label("Press a thing to try it on.", "Small")
	if deal and not ProgressManager.can_buy(trying):
		hint.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
		hint.text = tr("Magic gems still to find: %d") % (wanted.price - ProgressManager.gems_to_spend())
	v.add_child(hint)
	var back := UiTheme.button("Back", "", "back")
	back.pressed.connect(func():
		outfit_tried.emit(ProgressManager.worn)  # what was only tried on goes back on the shelf
		show_title())
	var buy := UiTheme.button("Buy", "PrimaryButton", "shop")
	if deal:
		buy.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
		buy.text = "%s  ◆ %d" % [tr("Buy"), wanted.price]
	buy.set_meta("buy", true)
	buy.disabled = not deal or not ProgressManager.can_buy(trying)
	buy.pressed.connect(func():
		if ProgressManager.buy(trying):
			Sfx.play("gem")
			show_shop(trying))
	v.add_child(_pair(back, buy))
	_open(shade)
	var look := ProgressManager.worn.duplicate()
	if deal:
		look[wanted.slot] = trying
	outfit_tried.emit(look)
	if focus:
		focus.grab_focus.call_deferred()  # after _open's own focus


## Settings as a card. From the pause menu, Back returns there.
func show_settings(from_pause: bool) -> void:
	var c := _card()
	var v: VBoxContainer = c[1]
	v.add_child(UiTheme.label("Settings", "Title"))
	for item in [["Sounds", "sfx"], ["Music", "music"]]:
		var row := HBoxContainer.new()
		var l := UiTheme.label(item[0], "", HORIZONTAL_ALIGNMENT_LEFT)
		l.custom_minimum_size.x = 200
		row.add_child(l)
		var s := HSlider.new()
		s.min_value = 0.0
		s.max_value = 1.0
		s.step = 0.1
		s.value = ProgressManager.settings[item[1]]
		s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		s.custom_minimum_size.y = 40
		var key: String = item[1]
		s.value_changed.connect(func(val): ProgressManager.set_setting(key, val))
		s.drag_ended.connect(func(_c): Sfx.play("click"))
		row.add_child(s)
		v.add_child(row)
	var big := CheckButton.new()
	big.text = "Big text"
	big.button_pressed = ProgressManager.settings.large_text
	big.toggled.connect(func(on): ProgressManager.set_setting("large_text", on))
	v.add_child(big)
	var langs := HBoxContainer.new()
	langs.alignment = BoxContainer.ALIGNMENT_CENTER
	langs.add_theme_constant_override("separation", 10)
	for code in [["en", "English"], ["ru", "Русский"], ["ro", "Română"]]:
		var b := UiTheme.button(code[1], "PrimaryButton" if TranslationServer.get_locale().begins_with(code[0]) else "")
		b.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
		var lc: String = code[0]
		b.pressed.connect(func():
			ProgressManager.set_setting("lang", lc)
			TranslationServer.set_locale(lc)
			show_settings(from_pause))
		langs.add_child(b)
	v.add_child(langs)
	var reset := UiTheme.button("Start over")
	reset.pressed.connect(func(): _confirm_reset(from_pause))
	reset.visible = not from_pause
	v.add_child(reset)
	var back := UiTheme.button("Back", "PrimaryButton", "back")
	back.pressed.connect(func(): show_pause() if from_pause else show_title())
	v.add_child(back)
	_open(c[0])


func _confirm_reset(from_pause: bool) -> void:
	var c := _card()
	var v: VBoxContainer = c[1]
	v.add_child(UiTheme.label("Start over? All levels and gems will be forgotten.", "Big"))
	var yes := UiTheme.button("Yes, start over")
	yes.pressed.connect(func():
		SaveManager.reset_progress()
		show_title())
	v.add_child(yes)
	var no := UiTheme.button("No, keep my progress", "PrimaryButton")
	no.pressed.connect(func(): show_settings(from_pause))
	v.add_child(no)
	_open(c[0])
