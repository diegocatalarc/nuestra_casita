extends Node3D
## Base de los minijuegos: modelos de Blender, sombreado de dibujo, atardecer del valle e interfaz con el estilo de la casita.

const Bridge = preload("res://bridge.gd")
const Persona = preload("res://persona.gd")
const DIBUJO = preload("res://dibujo.gdshader")
const LINEA = preload("res://linea.gdshader")
var params: Dictionary = {}
var _mats := {}
var _line: ShaderMaterial

## Material de dibujo de un color liso (piezas sueltas).
func mat(color: String) -> ShaderMaterial:
	return paint(color, 1.0)

## tint: color de las partes teñibles · base: 0,7 en los modelos de Blender, 1 en las piezas sueltas · line: con contorno · glow: brillo propio.
func paint(tint := "#ffffff", base := 0.7, line := false, glow := 0.0) -> ShaderMaterial:
	var k := "%s %s %s %s" % [tint, base, line, glow]
	if _mats.has(k):
		return _mats[k]
	var m := ShaderMaterial.new()
	m.shader = DIBUJO
	m.set_shader_parameter("tinte", Color(tint))
	m.set_shader_parameter("base", base)
	m.set_shader_parameter("luz", glow)
	if line:
		if _line == null:
			_line = ShaderMaterial.new()
			_line.shader = LINEA
		m.next_pass = _line
	_mats[k] = m
	return m

var _models := {}
## Malla de godot/modelos/minis.glb (tools/blender/minis.py).
func model(name: String) -> Mesh:
	if _models.is_empty():
		var sc: Node = load("res://modelos/minis.glb").instantiate()
		for n in sc.find_children("*", "MeshInstance3D", true, false):
			_models[str(n.name)] = n.mesh
		sc.free()
	return _models.get(name)

func put(parent: Node3D, name: String, pos := Vector3.ZERO, o := {}) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = model(name)
	mi.material_override = paint(o.get("tint", "#ffffff"), 0.7, o.get("line", false), o.get("glow", 0.0))
	mi.position = pos
	mi.rotation.y = o.get("rot", 0.0)
	mi.scale = Vector3.ONE * float(o.get("s", 1.0))
	mi.extra_cull_margin = 14.0 # el dibujo se dobla: sin esto desaparecería en las curvas
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

## Curva del camino: se calcula igual para todos según la distancia.
func bend(z: float, down := -0.0011) -> void:
	RenderingServer.global_shader_parameter_set("curva", Vector3(0.0052 * sin(z / 60.0) + 0.0016 * sin(z / 27.0 + 1.3), down + 0.0006 * sin(z / 38.0), 0))

func part(parent: Node3D, mesh: Mesh, color: String, pos: Vector3, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat(color)
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

var _blob_mesh: PlaneMesh
var _blob_mat: ShaderMaterial
## Sombra suave de disco bajo un objeto (más barata y bonita que las sombras reales en móvil).
func blob(parent: Node3D, r: float, pos := Vector3.ZERO) -> MeshInstance3D:
	if _blob_mesh == null:
		_blob_mesh = PlaneMesh.new()
		_blob_mesh.size = Vector2(2.3, 2.3)
		_blob_mat = ShaderMaterial.new()
		_blob_mat.shader = preload("res://sombra.gdshader")
	var mi := MeshInstance3D.new()
	mi.mesh = _blob_mesh
	mi.material_override = _blob_mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.extra_cull_margin = 14.0
	mi.position = pos + Vector3(0, 0.035, 0)
	mi.scale = Vector3(r, 1, r)
	parent.add_child(mi)
	return mi

## Suelo alargado con divisiones (para que se pueda doblar) y un sombreador propio.
func strip(parent: Node3D, w: float, shader: Shader, pos := Vector3.ZERO, o := {}) -> MeshInstance3D:
	var pm := PlaneMesh.new()
	pm.size = Vector2(w, 210)
	pm.subdivide_depth = 70
	pm.subdivide_width = 3
	var m := ShaderMaterial.new()
	m.shader = shader
	for k in o:
		m.set_shader_parameter(k, o[k])
	var mi := MeshInstance3D.new()
	mi.mesh = pm
	mi.material_override = m
	mi.position = pos
	mi.extra_cull_margin = 60.0
	parent.add_child(mi)
	return mi

## Chispas de un color (premios, polvo, salpicaduras).
func burst(pos: Vector3, color: String, n := 10, up := 3.0) -> void:
	var c := CPUParticles3D.new()
	c.mesh = ball(0.055, 6)
	c.material_override = paint(color, 1.0, false, 0.35)
	c.amount = n
	c.one_shot = true
	c.explosiveness = 0.95
	c.lifetime = 0.55
	c.direction = Vector3.UP
	c.spread = 70.0
	c.initial_velocity_min = up * 0.5
	c.initial_velocity_max = up
	c.gravity = Vector3(0, -7, 0)
	c.position = pos
	add_child(c)
	c.emitting = true
	get_tree().create_timer(1.0).timeout.connect(c.queue_free)

## Tres filas de montañas al fondo: siguen a quien juega y se deslizan un poco con las curvas.
func build_mountains() -> Node3D:
	var root := Node3D.new()
	add_child(root)
	var r := RandomNumberGenerator.new()
	r.seed = 5
	var cols := [["#c98a94", "#f6d3c2"], ["#a5738d", "#eebfae"], ["#6f7f62", "#93a068"]]
	for k in 3:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var z := -178.0 + k * 9.0
		var hmax: float = [34.0, 20.0, 10.0][k]
		var step: float = [30.0, 21.0, 15.0][k]
		var x := -190.0
		var low := Color(cols[k][0])
		var high := Color(cols[k][1])
		while x < 190.0:
			var w := step * r.randf_range(0.9, 1.7)
			var h: float = hmax * r.randf_range(0.45, 1.0) * (0.6 + 0.6 * minf(1.0, absf(x) / 90.0))
			var px := x + w * r.randf_range(-0.2, 0.2)
			var ridge := px + w * 0.16
			var tri := func(a: Vector3, b: Vector3, c: Vector3, col: Color) -> void:
				for p in [a, b, c]:
					st.set_color(col.lerp(Color("#ffcfa6"), clampf(0.55 - p.y / hmax, 0.0, 0.55)))
					st.add_vertex(p)
			var top := Vector3(px, h, z)
			tri.call(Vector3(x - w, -14, z), top, Vector3(ridge, -14, z), low.lerp(high, 0.55)) # cara al sol
			tri.call(Vector3(ridge, -14, z), top, Vector3(x + w, -14, z), low)
			if k < 2: # nieve en la cima
				tri.call(Vector3(px - w * 0.17, h * 0.83 - 2.4, z + 0.4), top + Vector3(0, 0, 0.4), Vector3(px + w * 0.05, h * 0.76 - 2.4, z + 0.4), Color("#fff1e2"))
				tri.call(Vector3(px + w * 0.05, h * 0.76 - 2.4, z + 0.4), top + Vector3(0, 0, 0.4), Vector3(px + w * 0.17, h * 0.85 - 2.4, z + 0.4), Color("#e7b9b4"))
			x += w * 0.8
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.vertex_color_use_as_albedo = true
		m.vertex_color_is_srgb = true
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		m.disable_fog = true
		mi.material_override = m
		root.add_child(mi)
	return root

## Corazones de vida: dibujados a mano (la fuente de Godot no los trae). Devuelve el control; meta «n» = llenos.
func hearts_bar(parent: Control, total := 3) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(34 * total, 32)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.set_meta("n", total)
	c.draw.connect(func() -> void:
		for i in total:
			var pts := PackedVector2Array()
			for q in 28:
				var a := TAU * q / 28.0
				pts.append(Vector2(17 + 34 * i + 16.0 * pow(sin(a), 3) * 0.88, 15 - (13.0 * cos(a) - 5.0 * cos(2 * a) - 2.0 * cos(3 * a) - cos(4 * a)) * 0.88))
			var full: bool = i < int(c.get_meta("n"))
			c.draw_colored_polygon(pts, Color("#ff5f8a") if full else Color("#ead9cc"))
			pts.append(pts[0])
			c.draw_polyline(pts, Color("#8a3350") if full else Color("#c9b3a4"), 2.0, true)
			if full:
				c.draw_circle(Vector2(11 + 34 * i, 9), 2.6, Color("#ffd6e2")))
	parent.add_child(c)
	return c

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

## Atardecer del valle: cielo, luz dorada de lado y bruma cálida a lo lejos.
func build_sky() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color("#7c9fd6")
	sm.sky_horizon_color = Color("#ffc99c")
	sm.sky_curve = 0.11
	sm.ground_horizon_color = Color("#ffcfa6")
	sm.ground_bottom_color = Color("#d9b48c")
	sm.sun_angle_max = 22.0
	sm.sun_curve = 0.06
	sky.sky_material = sm
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#c3b6dc")
	env.ambient_light_energy = 0.5
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_DEPTH
	env.fog_light_color = Color("#ffcfa6")
	env.fog_depth_begin = 34.0
	env.fog_depth_end = 105.0
	env.fog_depth_curve = 1.4
	env.fog_density = 0.9
	env.fog_sky_affect = 0.0
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)

	var sun := DirectionalLight3D.new()
	sun.rotation = Vector3(deg_to_rad(-34), deg_to_rad(52), 0)
	sun.light_color = Color("#ffdcb0")
	sun.light_energy = 0.84
	sun.shadow_enabled = false # en web (Compatibility) las sombras sobreexponen la escena: usamos sombras de disco (blob)
	sun.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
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
