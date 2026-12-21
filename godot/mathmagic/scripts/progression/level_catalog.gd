class_name LevelCatalog
extends RefCounted
## The worlds (islands) and their levels in order. Titles and goals are translation keys.
## The levels are one flat list, so "the next level" and the save never care about worlds; a world is a title, the
## skills its puzzles and boss draw from, and a look. A new level is a new entry and a new scene.

## skills: what the world teaches (its boss picks the child's weakest of these). mixed: what a "mixed" puzzle
## chooses between. theme: a key of LevelEnvironment.THEMES. locked: what the map says while the island is closed.
const WORLDS := [
	{id = "addition", title = "Island of Addition", skills = ["add", "sub", "missing"], mixed = ["add", "sub"], theme = "meadow", locked = ""},
	{id = "multiplication", title = "Island of Multiplication", skills = ["mul", "factor"], mixed = ["mul", "factor"], theme = "sunset",
		locked = "Calm the Stone Guardian to sail here."},
]

const LEVELS := [
	{id = "beach", world = "addition", scene = "res://scenes/levels/level_1.tscn", title = "Counting Beach", goal = "Count the stones and open the gates."},
	{id = "bridge", world = "addition", scene = "res://scenes/levels/level_2.tscn", title = "Broken Bridges", goal = "Find the missing stones and fix the bridges."},
	{id = "garden", world = "addition", scene = "res://scenes/levels/level_3.tscn", title = "Gate Garden", goal = "Add and take away to open the gates."},
	{id = "windmill", world = "addition", scene = "res://scenes/levels/level_4.tscn", title = "Windmill Hill", goal = "Power the lift, then fix the bridge."},
	{id = "guardian", world = "addition", scene = "res://scenes/levels/level_5.tscn", title = "Stone Guardian", goal = "Calm the Stone Guardian."},
	{id = "orchard", world = "multiplication", scene = "res://scenes/levels/level_6.tscn", title = "Equal Orchards", goal = "Count the equal piles and open the gates."},
	{id = "rows", world = "multiplication", scene = "res://scenes/levels/level_7.tscn", title = "Stone Rows", goal = "Build the bridges span by span."},
	{id = "batteries", world = "multiplication", scene = "res://scenes/levels/level_8.tscn", title = "Crystal Batteries", goal = "Find how many crystals each machine needs."},
	{id = "harbor", world = "multiplication", scene = "res://scenes/levels/level_9.tscn", title = "Sunset Harbor", goal = "Use everything you learned about equal groups."},
	{id = "crystal_guardian", world = "multiplication", scene = "res://scenes/levels/level_10.tscn", title = "Crystal Guardian", goal = "Calm the Crystal Guardian."},
]


static func count() -> int:
	return LEVELS.size()


static func get_level(index: int) -> Dictionary:
	return LEVELS[clampi(index, 0, LEVELS.size() - 1)]


static func index_of(id: String) -> int:
	for i in LEVELS.size():
		if LEVELS[i].id == id:
			return i
	return -1


static func world(id: String) -> Dictionary:
	for w in WORLDS:
		if w.id == id:
			return w
	return WORLDS[0]


## The world a level belongs to. Anything outside the list (a puzzle built on its own in a test) is the first world.
static func world_of(index: int) -> Dictionary:
	return world(get_level(index).world) if index >= 0 and index < LEVELS.size() else WORLDS[0]


## The indices of a world's levels, in order.
static func levels_of(world_id: String) -> Array[int]:
	var out: Array[int] = []
	for i in LEVELS.size():
		if LEVELS[i].world == world_id:
			out.append(i)
	return out


## True for the level that ends its island (its boss): the next level, if any, is on another one.
static func is_last_of_world(index: int) -> bool:
	return index >= LEVELS.size() - 1 or LEVELS[index + 1].world != LEVELS[index].world
