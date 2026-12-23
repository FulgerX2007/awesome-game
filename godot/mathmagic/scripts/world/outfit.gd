class_name Outfit
extends RefCounted
## Dresses a hero in what the shop sells. `worn` is {slot: item id} (see ShopCatalog); a missing or empty slot
## keeps the hero's own look. Everything is built from primitives and models already in the game.

## The hero's own headgear, hidden under a hat from the shop. (Hoods are part of the head and stay.)
const OWN_HATS := ["Mage_Hat", "Knight_Helmet", "Knight_HelmetVisor", "Barbarian_BearHat"]
const CAPES := {cape_red = Color("#e63950"), cape_sea = Color("#1fb5c9"), cape_gold = Color("#ffbe2e")}


static func dress(hero: Node3D, worn: Dictionary) -> void:
	var skeleton: Skeleton3D = hero.find_children("*", "Skeleton3D", true, false).front()
	if skeleton == null:
		return
	var hat := make_hat(worn.get("hat", ""))
	if hat:
		_put_on_head(skeleton, hat)
	if CAPES.has(worn.get("cape", "")):
		_color_cape(skeleton, CAPES[worn.cape])


## The hat follows the head bone and sits on top of whatever head this hero has.
static func _put_on_head(skeleton: Skeleton3D, hat: Node3D) -> void:
	var top := 2.18
	for m in skeleton.find_children("*", "MeshInstance3D", true, false):
		if OWN_HATS.has(String(m.name)):
			(m as MeshInstance3D).visible = false
		elif String(m.name).ends_with("_Head"):
			top = (m as MeshInstance3D).get_aabb().end.y
	var mount := BoneAttachment3D.new()
	mount.name = "ShopHat"
	mount.bone_name = "head"
	skeleton.add_child(mount)
	hat.position.y += top - skeleton.get_bone_global_rest(skeleton.find_bone("head")).origin.y
	mount.add_child(hat)


## Recolours the hero's cape. The barbarian has none, so he borrows the knight's: they share one skeleton.
static func _color_cape(skeleton: Skeleton3D, color: Color) -> void:
	var cape: MeshInstance3D
	for m in skeleton.find_children("*_Cape", "MeshInstance3D", true, false):
		cape = m
	if cape == null:
		var knight := Art.instance("heroes/Knight")
		var theirs: MeshInstance3D = knight.find_child("Knight_Cape", true, false)
		cape = MeshInstance3D.new()
		cape.mesh = theirs.mesh
		cape.skin = theirs.skin
		cape.name = "Shop_Cape"
		skeleton.add_child(cape)
		cape.skeleton = NodePath("..")
		knight.free()
	var m := Art.material(color).duplicate() as StandardMaterial3D
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	cape.material_override = m


## A hat with its origin on top of the head (y = 0), or null. One unit is about the width of a head.
static func make_hat(id: String) -> Node3D:
	var hat := Node3D.new()
	match id:
		"party":
			_cylinder(hat, 0.0, 0.36, 0.8, Vector3(0, 0.3, 0), Color("#ff5fa2"))
			for i in 2:  # stripes hug the cone
				var y := 0.08 + i * 0.26
				var r := 0.36 * (0.7 - y) / 0.8
				_cylinder(hat, r - 0.015, r + 0.03, 0.09, Vector3(0, y, 0), Color("#ffe066"))
			_ball(hat, 0.12, Vector3(0, 0.74, 0), Color("#7ce7ff"))
			hat.rotation_degrees.z = -8.0
		"wreath":
			_ring(hat, 0.44, 0.56, Vector3(0, -0.24, 0), Color("#3fae5a"))
			var petals := [Color("#ff7ab8"), Color("#ffe066"), Color("#ffffff"), Color("#a98bff")]
			for i in 10:
				var a := TAU * i / 10.0
				var at := Vector3(cos(a) * 0.52, -0.2, sin(a) * 0.52)
				_ball(hat, 0.12, at, petals[i % 4])
				_ball(hat, 0.06, at * Vector3(1.18, 1.0, 1.18) + Vector3(0, 0.06, 0), Color("#ffb02e") if i % 4 != 1 else Color("#ff8a3d"))
		"crown":
			var gold := Color("#ffc928")
			hat.position.y = -0.05
			_cylinder(hat, 0.43, 0.4, 0.22, Vector3.ZERO, gold)
			var gems := [Color("#ff4d8d"), Color("#4cc9f0"), Color("#5be37d")]
			for i in 6:
				var a := TAU * i / 6.0 + TAU / 4.0
				var out := Vector3(cos(a), 0, sin(a))
				_cylinder(hat, 0.0, 0.15, 0.32, out * 0.36 + Vector3(0, 0.22, 0), gold)
				_ball(hat, 0.055, out * 0.36 + Vector3(0, 0.4, 0), gold)
				_ball(hat, 0.07, out * 0.42, gems[i % 3])
		_:
			hat.free()
			return null
	return hat


## The body of a friend, about half a metre tall, feet (or belly) at y = 0, looking along +Z. Null if unknown.
static func make_pet(id: String) -> Node3D:
	var pet := Node3D.new()
	match id:
		"pebble":
			var rock := Art.instance("hexagon/rock_single_B")
			rock.scale = Vector3.ONE * 3.2
			pet.add_child(rock)
			_eyes(pet, 0.13, Vector3(0, 0.2, 0.4), 0.085)
		"cloud":
			for b in [[0.24, Vector3(0, 0.3, 0)], [0.18, Vector3(-0.24, 0.24, 0)], [0.19, Vector3(0.24, 0.25, 0)], [0.15, Vector3(0.1, 0.44, -0.02)]]:
				_ball(pet, b[0], b[1], Color("#f4faff"))
			_eyes(pet, 0.09, Vector3(0, 0.32, 0.22), 0.045)
		"sprite":
			var jewel := Art.kenney("kenney_platformer/jewel")
			jewel.scale = Vector3.ONE * 1.6
			jewel.position = Vector3(-0.5, -0.185, 0.5) * 1.6 + Vector3(0, 0.34, 0)
			for m in jewel.find_children("*", "MeshInstance3D", true, false):
				(m as MeshInstance3D).material_override = Art.material(Color("#8f6bff"), 0.5)
			pet.add_child(jewel)
			_eyes(pet, 0.08, Vector3(0, 0.36, 0.22), 0.05)
		_:
			pet.free()
			return null
	return pet


static func _eyes(parent: Node3D, apart: float, at: Vector3, r: float) -> void:
	for side in [-1, 1]:
		_ball(parent, r, at + Vector3(side * apart, 0, 0), Color("#23304a"))
		_ball(parent, r * 0.4, at + Vector3(side * apart + r * 0.3, r * 0.4, r * 0.75), Color.WHITE)


static func _add(parent: Node3D, mesh: Mesh, at: Vector3, color: Color) -> void:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = Art.material(color)
	m.position = at
	parent.add_child(m)


static func _ball(parent: Node3D, r: float, at: Vector3, color: Color) -> void:
	var s := SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = 12
	s.rings = 6
	_add(parent, s, at, color)


static func _cylinder(parent: Node3D, top: float, bottom: float, height: float, at: Vector3, color: Color) -> void:
	var c := CylinderMesh.new()
	c.top_radius = top
	c.bottom_radius = bottom
	c.height = height
	c.radial_segments = 16
	c.rings = 0
	_add(parent, c, at, color)


static func _ring(parent: Node3D, inner: float, outer: float, at: Vector3, color: Color) -> void:
	var t := TorusMesh.new()
	t.inner_radius = inner
	t.outer_radius = outer
	t.rings = 20
	t.ring_segments = 8
	_add(parent, t, at, color)
