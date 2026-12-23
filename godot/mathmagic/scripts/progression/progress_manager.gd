extends Node
## Autoload ProgressManager: which levels are open and finished and with how many stars, which gems were found,
## what they bought and what of it the hero wears, and the settings.
## Pure state with signals; SaveManager writes it to disk when it changes.

signal progress_changed
signal settings_changed
signal outfit_changed

const GEMS_PER_LEVEL := 3
const MAX_STARS := 3
const DEFAULT_SETTINGS := {sfx = 0.8, music = 0.5, lang = "", large_text = false, hero = "mage"}

var unlocked := 1                 # how many levels can be played, counting from the first
var completed: Array[String] = [] # level ids
var stars := {}                   # level id -> 1..3, the best result so far
var gems := {}                    # level id -> Array[String] of gem names
var owned: Array[String] = []     # shop item ids, in the order they were bought
var worn := {}                    # slot -> item id; an empty slot is not here
var settings := DEFAULT_SETTINGS.duplicate()


func reset() -> void:
	unlocked = 1
	completed = []
	stars = {}
	gems = {}
	owned = []
	worn = {}
	progress_changed.emit()
	outfit_changed.emit()


func is_unlocked(index: int) -> bool:
	return index >= 0 and index < unlocked


func is_completed(index: int) -> bool:
	return index >= 0 and index < LevelCatalog.count() and completed.has(LevelCatalog.get_level(index).id)


func all_completed() -> bool:
	return completed.size() >= LevelCatalog.count()


## The level the Play button continues: the first one not finished yet, else the last.
func next_level() -> int:
	for i in LevelCatalog.count():
		if not is_completed(i) and is_unlocked(i):
			return i
	return LevelCatalog.count() - 1


## Finishing a level is always worth a star; a replay can only add stars, never take one away.
func complete_level(index: int, earned := 1) -> void:
	var id: String = LevelCatalog.get_level(index).id
	stars[id] = maxi(clampi(earned, 1, MAX_STARS), stars.get(id, 0))
	if not completed.has(id):
		completed.append(id)
	unlocked = clampi(maxi(unlocked, index + 2), 1, LevelCatalog.count())
	progress_changed.emit()


## The best result of a level: 0 while it is not finished. Levels finished before there were stars have one.
func stars_of(index: int) -> int:
	return clampi(stars.get(LevelCatalog.get_level(index).id, 1), 1, MAX_STARS) if is_completed(index) else 0


## The island map as data, top to bottom: for every world a row {kind = "world", id, title, open, locked} and then
## its levels {kind = "level", index, id, title, open, completed, stars, gems}. An island is open once its first level is.
func map_rows() -> Array:
	var rows := []
	for w in LevelCatalog.WORLDS:
		var levels := LevelCatalog.levels_of(w.id)
		if levels.is_empty():
			continue
		rows.append({kind = "world", id = w.id, title = w.title, open = is_unlocked(levels[0]), locked = w.locked})
		for i in levels:
			var info: Dictionary = LevelCatalog.get_level(i)
			rows.append({kind = "level", index = i, id = info.id, title = info.title, open = is_unlocked(i),
				completed = is_completed(i), stars = stars_of(i), gems = gem_count(info.id)})
	return rows


func has_gem(level_id: String, gem: String) -> bool:
	return gems.get(level_id, []).has(gem)


## Gems are saved the moment they are picked up, so leaving the level never loses one.
func collect_gem(level_id: String, gem: String) -> void:
	if has_gem(level_id, gem):
		return
	var list: Array = gems.get(level_id, [])
	list.append(gem)
	gems[level_id] = list
	progress_changed.emit()


func gem_count(level_id: String) -> int:
	return gems.get(level_id, []).size()


func total_gems() -> int:
	var n := 0
	for k in gems:
		n += gems[k].size()
	return n


# --- the shop -------------------------------------------------------------------------------------------------

## Gems left to spend. What was spent is not stored: it is the price of what is owned, so the two always agree.
func gems_to_spend() -> int:
	return maxi(0, total_gems() - ShopCatalog.price_of(owned))


func can_buy(id: String) -> bool:
	var item := ShopCatalog.item(id)
	return not item.is_empty() and not owned.has(id) and gems_to_spend() >= item.price


## Buys an item and puts it on. False (and nothing changes) when it is unknown, owned or too expensive.
func buy(id: String) -> bool:
	if not can_buy(id):
		return false
	owned.append(id)
	worn[ShopCatalog.item(id).slot] = id
	progress_changed.emit()
	outfit_changed.emit()
	return true


func is_worn(id: String) -> bool:
	return worn.values().has(id)


## Puts an owned item on, or takes it off when it is on already.
func toggle_worn(id: String) -> void:
	if not owned.has(id):
		return
	var slot: String = ShopCatalog.item(id).slot
	if worn.get(slot, "") == id:
		worn.erase(slot)
	else:
		worn[slot] = id
	progress_changed.emit()
	outfit_changed.emit()


func set_setting(key: String, value: Variant) -> void:
	if settings.get(key) == value:
		return
	settings[key] = value
	settings_changed.emit()
	progress_changed.emit()


# --- save data ------------------------------------------------------------------------------------------------

func to_dict() -> Dictionary:
	return {unlocked = unlocked, completed = completed.duplicate(), stars = stars.duplicate(), gems = gems.duplicate(true),
		owned = owned.duplicate(), worn = worn.duplicate(), settings = settings.duplicate()}


## Takes whatever was on disk and keeps only what makes sense: unknown levels, wrong types and
## out-of-range numbers fall back to defaults instead of breaking the game.
func from_dict(d: Variant) -> void:
	unlocked = 1
	completed = []
	stars = {}
	gems = {}
	owned = []
	worn = {}
	settings = DEFAULT_SETTINGS.duplicate()
	if not d is Dictionary:
		return
	var ids := LevelCatalog.LEVELS.map(func(l): return l.id)
	if d.get("completed") is Array:
		for id in d.completed:
			if _is_str(id) and ids.has(str(id)) and not completed.has(str(id)):
				completed.append(str(id))
	var u = d.get("unlocked")
	unlocked = clampi(int(u) if (u is int or u is float) else 1, 1, LevelCatalog.count())
	for id in completed:  # a finished level always opens the next one
		unlocked = clampi(maxi(unlocked, ids.find(id) + 2), 1, LevelCatalog.count())
	if d.get("stars") is Dictionary:
		for id in completed:
			var n = d.stars.get(id)
			if n is int or n is float:
				stars[id] = clampi(int(n), 1, MAX_STARS)
	if d.get("owned") is Array:
		for id in d.owned:
			if _is_str(id) and not ShopCatalog.item(str(id)).is_empty() and not owned.has(str(id)):
				owned.append(str(id))
	if d.get("worn") is Dictionary:
		for slot in d.worn:
			var id = d.worn[slot]
			if _is_str(id) and owned.has(str(id)) and ShopCatalog.item(str(id)).slot == str(slot):
				worn[str(slot)] = str(id)
	if d.get("gems") is Dictionary:
		for id in d.gems:
			if _is_str(id) and ids.has(str(id)) and d.gems[id] is Array:
				var list: Array = []
				for g in d.gems[id]:
					if _is_str(g) and not list.has(str(g)) and list.size() < GEMS_PER_LEVEL:
						list.append(str(g))
				gems[str(id)] = list
	if d.get("settings") is Dictionary:
		var s: Dictionary = d.settings
		for k in ["sfx", "music"]:
			if s.get(k) is float or s.get(k) is int:
				settings[k] = clampf(float(s[k]), 0.0, 1.0)
		if _is_str(s.get("lang")) and str(s.lang) in ["", "en", "ru", "ro"]:
			settings.lang = str(s.lang)
		if _is_str(s.get("hero")) and Art.hero_ids().has(str(s.hero)):
			settings.hero = str(s.hero)
		if s.get("large_text") is bool:
			settings.large_text = s.large_text


static func _is_str(v: Variant) -> bool:
	return v is String or v is StringName
