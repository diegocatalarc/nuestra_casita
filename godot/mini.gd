extends Node3D
## Base de los minijuegos: piezas low poly, sombras de disco, cielo e interfaz con el estilo de la casita.

const Bridge = preload("res://bridge.gd")
var params: Dictionary = {}
var _mats := {}

func mat(color: String) -> StandardMaterial3D:
	if _mats.has(color):
		return _mats[color]
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(color)
	m.roughness = 1.0
	m.metallic_specular = 0.15
	_mats[color] = m
	return m

func part(parent: Node3D, mesh: Mesh, color: String, pos: Vector3, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat(color)
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

var _blob_mesh: CylinderMesh
var _blob_mat: StandardMaterial3D
## Sombra suave de disco bajo un objeto (más barata y bonita que las sombras reales en móvil).
func blob(parent: Node3D, r: float, pos := Vector3.ZERO) -> MeshInstance3D:
	if _blob_mesh == null:
		_blob_mesh = cyl(1.0, 1.0, 0.01, 16)
		_blob_mat = StandardMaterial3D.new()
		_blob_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_blob_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_blob_mat.albedo_color = Color(0.18, 0.22, 0.12, 0.28)
	var mi := MeshInstance3D.new()
	mi.mesh = _blob_mesh
	mi.material_override = _blob_mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.position = pos + Vector3(0, 0.02, 0)
	mi.scale = Vector3(r, 1, r)
	parent.add_child(mi)
	return mi

func box(x: float, y: float, z: float) -> BoxMesh:
	var b := BoxMesh.new()
	b.size = Vector3(x, y, z)
	return b

func cyl(top: float, bottom: float, h: float, seg := 8) -> CylinderMesh:
	var c := CylinderMesh.new()
	c.top_radius = top
	c.bottom_radius = bottom
	c.height = h
	c.radial_segments = seg
	c.rings = 1
	return c

func ball(r: float, seg := 10) -> SphereMesh:
	var s := SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = seg
	s.rings = seg / 2
	return s

func build_sky() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color("#8ec3ea")
	sm.sky_horizon_color = Color("#fde2cf")
	sm.ground_horizon_color = Color("#fde2cf")
	sm.ground_bottom_color = Color("#a9cf8a")
	sky.sky_material = sm
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#c7d3e8")
	env.ambient_light_energy = 0.42
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.fog_enabled = true
	env.fog_light_color = Color("#fbe6d8")
	env.fog_density = 0.006
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	var sun := DirectionalLight3D.new()
	sun.rotation = Vector3(deg_to_rad(-48), deg_to_rad(28), 0)
	sun.light_color = Color("#fff1dc")
	sun.light_energy = 0.8
	sun.shadow_enabled = false # en web (Compatibility) las sombras sobreexponen la escena: usamos sombras de disco (blob)
	sun.directional_shadow_max_distance = 45.0
	add_child(sun)

func _label(parent: Control, size: int, color := "#5b4636") -> Label:
	var l := Label.new()
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", Color(color))
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	parent.add_child(l)
	return l

func _panel_style(bg: String, radius := 22) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(bg)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 22
	sb.content_margin_right = 22
	sb.content_margin_top = 12
	sb.content_margin_bottom = 12
	sb.shadow_color = Color(0, 0, 0, 0.12)
	sb.shadow_size = 8
	return sb

func _button(parent: Control, text: String, primary: bool, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", 26)
	var normal := _panel_style("#e88aa6" if primary else "#fff7ef")
	normal.border_color = Color("#e88aa6")
	normal.set_border_width_all(3)
	var hover := normal.duplicate()
	hover.bg_color = Color("#f19bb5") if primary else Color("#fde9ef")
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("pressed", hover)
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.add_theme_color_override("font_color", Color("#ffffff") if primary else Color("#b0506e"))
	b.add_theme_color_override("font_hover_color", Color("#ffffff") if primary else Color("#b0506e"))
	b.add_theme_color_override("font_pressed_color", Color("#ffffff") if primary else Color("#b0506e"))
	b.pressed.connect(cb)
	parent.add_child(b)
	return b
