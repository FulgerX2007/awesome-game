class_name ShopCatalog
extends RefCounted
## What the magic gems buy: things to wear and friends to walk with. They only change how the hero looks, never
## how a level plays. Everything together costs less than the gems hidden in the game, so nothing is ever a
## wrong choice. Names are translation keys; Outfit builds what each item looks like.

const SLOTS := [
	{id = "hat", title = "Hats"},
	{id = "cape", title = "Capes"},
	{id = "pet", title = "Friends"},
]

const ITEMS := [
	{id = "party", slot = "hat", name = "Party hat", price = 2},
	{id = "wreath", slot = "hat", name = "Flower wreath", price = 2},
	{id = "crown", slot = "hat", name = "Crown", price = 5},
	{id = "cape_red", slot = "cape", name = "Red cape", price = 2},
	{id = "cape_sea", slot = "cape", name = "Sea cape", price = 2},
	{id = "cape_gold", slot = "cape", name = "Golden cape", price = 3},
	{id = "pebble", slot = "pet", name = "Pebble", price = 3},
	{id = "cloud", slot = "pet", name = "Little cloud", price = 3},
	{id = "sprite", slot = "pet", name = "Gem sprite", price = 4},
]


## The item, or {} when there is no such id.
static func item(id: String) -> Dictionary:
	for i in ITEMS:
		if i.id == id:
			return i
	return {}


static func items_of(slot: String) -> Array:
	return ITEMS.filter(func(i): return i.slot == slot)


static func price_of(ids: Array) -> int:
	var n := 0
	for id in ids:
		n += item(id).get("price", 0)
	return n
