extends Node3D
## «Carrera del burro»: 60 segundos por un camino del valle recogiendo zanahorias.
## Misma pista para las dos personas el mismo día (semilla de la URL). Sin «game over»: tropezar solo hace perder zanahorias.

const Bridge = preload("res://bridge.gd")
const LANE_W := 1.7
const RUN_TIME := 60.0
const GRAVITY := 24.0
const JUMP_V := 8.2

var params: Dictionary = {}
var T: Dictionary = {}
var rng := RandomNumberGenerator.new()

var state := "intro"            # intro · count · run · end
var count_t := 0.0
var time_left := RUN_TIME
var dist := 0.0
var carrots := 0
var lane := 1
var px := 0.0
var py := 0.0
var vy := 0.0
var stumble := 0.0
var anim_t := 0.0
var next_row := 14.0
var next_deco := 0.0
var objs: Array = []             # {node, kind, lane, z, y, taken}
var decos: Array = []
var best := 0
var touch_start := Vector2.ZERO
var touching := false
var sent := false

var _mats := {}
var donkey: Node3D
var shadow: MeshInstance3D
var legs: Array = []
var cam: Camera3D
var ground: MeshInstance3D
var road: MeshInstance3D
var hills: Node3D
var hud: Dictionary = {}

# ---------------------------------------------------------------- textos
const TEXTS := {
	"es": {
		"title": "Carrera del burro", "title_horse": "Carrera a caballo",
		"intro": "Recoge todas las zanahorias que puedas en 60 segundos.\nIzquierda y derecha para cambiar de carril, arriba o espacio para saltar.\nEn el móvil: desliza o toca los lados (el centro salta).",
		"start": "Toca o pulsa espacio para empezar", "carrots": "Zanahorias", "time": "Tiempo", "best": "Récord",
		"same": "Hoy la pista es la misma para los dos", "end": "¡Llegasteis!", "score": "%d zanahorias",
		"record": "¡Nuevo récord de la pareja!", "again": "Otra vez", "back": "Volver a la casita", "oops": "¡Uy! -%d",
		"go": "¡Ya!",
	},
	"en": {
		"title": "Donkey race", "title_horse": "Horse race",
		"intro": "Collect as many carrots as you can in 60 seconds.\nLeft and right to change lanes, up or space to jump.\nOn mobile: swipe or tap the sides (the middle jumps).",
		"start": "Tap or press space to start", "carrots": "Carrots", "time": "Time", "best": "Record",
		"same": "Today the track is the same for both of you", "end": "You made it!", "score": "%d carrots",
		"record": "New couple record!", "again": "Again", "back": "Back home", "oops": "Oops! -%d",
		"go": "Go!",
	},
}

func _ready() -> void:
	T = TEXTS.get(params.get("lang", "es"), TEXTS["es"])
	rng.seed = Bridge.seed_of("carrera" + str(params.get("seed", "nc")))
	best = int(params.get("best", "0"))
	_build_world()
	_build_donkey()
	_build_hud()
	_show_intro()
	if params.has("time"):            # solo pruebas: partida corta
		time_left = float(params["time"])
	if params.get("auto", "") == "1": # solo pruebas: piloto automático
		_begin()
	for i in 40:
		_spawn_deco()
	Bridge.send({"event": "ready", "game": "carrera"})

# ---------------------------------------------------------------- utilidades de modelos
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

func lane_x(l: int) -> float:
	return (l - 1) * LANE_W

# ---------------------------------------------------------------- mundo
func _build_world() -> void:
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

	var gp := PlaneMesh.new()
	gp.size = Vector2(90, 220)
	ground = part(self, gp, "#8cc46a", Vector3(0, 0, -80))
	var rp := PlaneMesh.new()
	rp.size = Vector2(LANE_W * 3 + 0.9, 220)
	road = part(self, rp, "#dcc99f", Vector3(0, 0.01, -80))
	# líneas de carril (rodadas de carro)
	for l in [0.5, 1.5]:
		var lp := PlaneMesh.new()
		lp.size = Vector2(0.12, 220)
		part(road, lp, "#c9b385", Vector3((l - 1.0) * LANE_W, 0.005, 0))

	# colinas lejanas (siguen al jugador: siempre en el horizonte)
	hills = Node3D.new()
	add_child(hills)
	for i in 9:
		var hx: float = (-1.0 if i % 2 == 0 else 1.0) * (16.0 + i * 5.0)
		var hm := ball(1.0, 12)
		var h := part(hills, hm, ["#9cc27e", "#a9cf8a", "#8fb873"][i % 3], Vector3(hx, -2.0, -70.0 - (i % 4) * 12.0))
		h.scale = Vector3(14.0 + i * 2.0, 7.0 + (i % 3) * 2.5, 10.0)
	cam = Camera3D.new()
	cam.fov = 58
	add_child(cam)

func _build_donkey() -> void:
	var horse: bool = params.get("mount", "donkey") == "horse"
	var body_c := "#8a5a3a" if horse else "#9c938b"
	var light_c := "#c99b74" if horse else "#e9e0d6"
	var dark_c := "#3b2a20" if horse else "#5d544e"
	donkey = Node3D.new()
	add_child(donkey)
	shadow = blob(self, 0.55)
	shadow.scale = Vector3(0.5, 1, 0.95)
	var s := 1.0 if horse else 0.9
	var body := CapsuleMesh.new()
	body.radius = 0.34 * s
	body.height = 1.35 * s
	part(donkey, body, body_c, Vector3(0, 0.82 * s, 0), Vector3(deg_to_rad(90), 0, 0))
	part(donkey, box(0.3 * s, 0.12, 0.8 * s), light_c, Vector3(0, 0.55 * s, 0))
	part(donkey, box(0.24 * s, 0.55 * s, 0.26 * s), body_c, Vector3(0, 1.12 * s, -0.55 * s), Vector3(deg_to_rad(-28), 0, 0))
	part(donkey, box(0.08, 0.5 * s, 0.3 * s), dark_c, Vector3(0, 1.22 * s, -0.5 * s), Vector3(deg_to_rad(-28), 0, 0))
	part(donkey, box(0.3 * s, 0.3 * s, 0.52 * s), body_c, Vector3(0, 1.36 * s, -0.82 * s), Vector3(deg_to_rad(12), 0, 0))
	part(donkey, box(0.26 * s, 0.22 * s, 0.2 * s), light_c, Vector3(0, 1.28 * s, -1.06 * s))
	var ear_h := 0.22 if horse else 0.4
	for sx in [-1.0, 1.0]:
		part(donkey, box(0.08, ear_h, 0.07), body_c, Vector3(sx * 0.1, 1.56 * s + ear_h * 0.3, -0.72 * s), Vector3(0, 0, sx * 0.25))
		part(donkey, ball(0.04, 6), "#2b2220", Vector3(sx * 0.155 * s, 1.42 * s, -0.95 * s))
	part(donkey, box(0.07, 0.5 * s, 0.07), dark_c, Vector3(0, 0.78 * s, 0.72 * s), Vector3(deg_to_rad(25), 0, 0))
	# silla rosa (la de la casita)
	part(donkey, box(0.5 * s, 0.08, 0.45 * s), "#e88aa6", Vector3(0, 1.17 * s, 0.02))
	part(donkey, box(0.52 * s, 0.03, 0.47 * s), "#fff3e6", Vector3(0, 1.22 * s, 0.02))
	for p in [Vector3(-0.2, 0, -0.42), Vector3(0.2, 0, -0.42), Vector3(-0.2, 0, 0.42), Vector3(0.2, 0, 0.42)]:
		var hip := Node3D.new()
		hip.position = Vector3(p.x * s, 0.62 * s, p.z * s)
		donkey.add_child(hip)
		part(hip, cyl(0.075, 0.065, 0.6 * s, 6), body_c, Vector3(0, -0.3 * s, 0))
		part(hip, cyl(0.07, 0.08, 0.08, 6), dark_c, Vector3(0, -0.6 * s, 0))
		legs.append(hip)

# ---------------------------------------------------------------- objetos de la pista
func _spawn_row(z: float) -> void:
	var r := rng.randf()
	var l := rng.randi_range(0, 2)
	if r < 0.28:
		for i in 5:
			_add("carrot", l, z - i * 1.4, 0.55)
	elif r < 0.52:
		_add("bale", l, z, 0.0)
		var l2 := (l + rng.randi_range(1, 2)) % 3
		for i in 3:
			_add("carrot", l2, z - i * 1.4, 0.55)
	elif r < 0.68:
		for k in 3:
			_add("fence", k, z, 0.0)
		_add("carrot", rng.randi_range(0, 2), z, 1.7)
	elif r < 0.84:
		var free := l
		for k in 3:
			if k != free:
				_add("bale", k, z, 0.0)
		if rng.randf() < 0.35:
			_add("heart", free, z, 0.7)
		else:
			_add("carrot", free, z, 0.55)
	else:
		_add("rock", l, z, 0.0)
		var gold := rng.randf() < 0.3
		_add("gold" if gold else "carrot", l, z - 3.0, 0.55)

func _add(kind: String, l: int, z: float, y: float) -> void:
	var n := Node3D.new()
	n.position = Vector3(lane_x(l), y, -z)
	add_child(n)
	match kind:
		"carrot", "gold":
			if y < 1.0:
				blob(n, 0.18, Vector3(0, -y, 0))
			var c := "#ffb43b" if kind == "gold" else "#f08a2e"
			part(n, cyl(0.13, 0.02, 0.5, 7), c, Vector3(0, 0, 0), Vector3(deg_to_rad(180), 0, 0))
			for a in [-0.35, 0.0, 0.35]:
				part(n, box(0.05, 0.22, 0.05), "#5aa64a", Vector3(a * 0.15, 0.32, 0), Vector3(0, 0, a))
		"heart":
			part(n, ball(0.17), "#ff6f9a", Vector3(-0.1, 0.08, 0))
			part(n, ball(0.17), "#ff6f9a", Vector3(0.1, 0.08, 0))
			part(n, cyl(0.24, 0.0, 0.34, 8), "#ff6f9a", Vector3(0, -0.14, 0))
		"bale":
			blob(n, 0.8)
			part(n, box(1.15, 0.9, 0.9), "#e7c35f", Vector3(0, 0.45, 0))
			part(n, box(1.17, 0.08, 0.92), "#b98c3a", Vector3(0, 0.62, 0))
			part(n, box(1.0, 0.75, 0.8), "#efd27a", Vector3(0, 1.25, 0))
		"fence":
			part(n, box(1.55, 0.12, 0.1), "#c9935a", Vector3(0, 0.45, 0))
			part(n, box(1.55, 0.12, 0.1), "#c9935a", Vector3(0, 0.22, 0))
			for sx in [-0.7, 0.7]:
				part(n, box(0.12, 0.6, 0.12), "#a8743f", Vector3(sx, 0.3, 0))
		"rock":
			blob(n, 0.55)
			part(n, ball(0.42, 6), "#a6a29c", Vector3(0, 0.2, 0))
			part(n, ball(0.25, 6), "#bdb9b2", Vector3(0.25, 0.12, 0.15))
	objs.append({"node": n, "kind": kind, "lane": l, "z": z, "y": y, "taken": false})

func _spawn_deco() -> void:
	var z := next_deco
	next_deco += rng.randf_range(1.6, 3.2)
	for side in [-1.0, 1.0]:
		var n := Node3D.new()
		var off := LANE_W * 1.5 + 0.9 + rng.randf_range(0.2, 9.0)
		n.position = Vector3(side * off, 0, -z - rng.randf_range(0, 1.5))
		add_child(n)
		var r := rng.randf()
		if r < 0.4:
			var h := rng.randf_range(1.4, 2.6)
			blob(n, h * 0.4)
			part(n, cyl(0.1, 0.14, h * 0.4, 6), "#7a5236", Vector3(0, h * 0.2, 0))
			var green: String = ["#5f9e4f", "#6cae55", "#4f8f4a"][rng.randi_range(0, 2)]
			part(n, cyl(0.0, h * 0.38, h * 0.75, 7), green, Vector3(0, h * 0.7, 0))
			part(n, cyl(0.0, h * 0.3, h * 0.6, 7), green, Vector3(0, h * 1.02, 0))
		elif r < 0.55:
			blob(n, 0.8)
			part(n, ball(rng.randf_range(0.6, 1.0), 8), "#f4b6c8", Vector3(0, 1.6, 0))
			part(n, cyl(0.09, 0.12, 1.3, 6), "#7a5236", Vector3(0, 0.65, 0))
		elif r < 0.85:
			var fc: String = ["#ffffff", "#ffd75e", "#f49bbb", "#b9a0f0"][rng.randi_range(0, 3)]
			for k in 4:
				part(n, ball(0.08, 6), fc, Vector3(rng.randf_range(-0.4, 0.4), 0.18, rng.randf_range(-0.4, 0.4)))
				part(n, box(0.03, 0.18, 0.03), "#5aa64a", Vector3(0, 0.09, 0))
		else:
			part(n, box(0.12, 0.7, 0.12), "#a8743f", Vector3(0, 0.35, 0))
			part(n, box(0.06, 0.1, 1.8), "#c9935a", Vector3(0, 0.55, 0))
		decos.append(n)

# ---------------------------------------------------------------- interfaz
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

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)

	var bar := HBoxContainer.new()
	bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	bar.offset_top = 14
	bar.offset_left = 60
	bar.offset_right = -60
	bar.alignment = BoxContainer.ALIGNMENT_CENTER
	bar.add_theme_constant_override("separation", 14)
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(bar)
	for k in ["carrots", "time", "best"]:
		var p := PanelContainer.new()
		p.add_theme_stylebox_override("panel", _panel_style("#fff7efe6", 18))
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		bar.add_child(p)
		hud[k] = _label(p, 24)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(center)
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _panel_style("#fff7eff2", 28))
	center.add_child(card)
	hud["card"] = card
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	card.add_child(col)
	hud["title"] = _label(col, 44, "#b0506e")
	hud["body"] = _label(col, 22)
	hud["body"].autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud["body"].custom_minimum_size = Vector2(520, 0)
	hud["hint"] = _label(col, 22, "#8a7462")
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 16)
	col.add_child(row)
	hud["again"] = _button(row, T["again"], false, _restart)
	hud["back"] = _button(row, T["back"], true, _close)
	hud["row"] = row

	hud["big"] = _label(center, 120, "#ffffff")
	hud["big"].add_theme_color_override("font_outline_color", Color("#e88aa6"))
	hud["big"].add_theme_constant_override("outline_size", 18)
	hud["big"].visible = false
	hud["pop"] = _label(root, 34, "#ffffff")
	hud["pop"].add_theme_color_override("font_outline_color", Color("#d0607e"))
	hud["pop"].add_theme_constant_override("outline_size", 12)
	hud["pop"].set_anchors_preset(Control.PRESET_CENTER)
	hud["pop"].modulate.a = 0.0
	_update_hud()

func _update_hud() -> void:
	hud["carrots"].text = "%s  %d" % [T["carrots"], carrots]
	hud["time"].text = "%s  %d" % [T["time"], ceili(max(time_left, 0.0))]
	hud["best"].text = "%s  %d" % [T["best"], max(best, carrots if state == "end" else 0)]

func _show_intro() -> void:
	state = "intro"
	hud["card"].visible = true
	hud["title"].text = T["title_horse"] if params.get("mount", "") == "horse" else T["title"]
	hud["body"].text = T["intro"]
	hud["hint"].text = T["start"] + "\n" + T["same"]
	hud["row"].visible = false
	_place_camera(1.0)

func _pop(text: String) -> void:
	hud["pop"].text = text
	hud["pop"].modulate.a = 1.0
	hud["pop"].position = Vector2(-120, -40)
	hud["pop"].size = Vector2(240, 60)

# ---------------------------------------------------------------- flujo
func _begin() -> void:
	state = "count"
	count_t = 3.0
	hud["card"].visible = false
	hud["big"].visible = true

func _restart() -> void:
	for o in objs:
		o["node"].queue_free()
	objs.clear()
	rng.seed = Bridge.seed_of("carrera" + str(params.get("seed", "nc")))
	dist = 0.0
	next_row = 14.0
	carrots = 0
	time_left = RUN_TIME
	lane = 1
	px = 0.0
	py = 0.0
	vy = 0.0
	stumble = 0.0
	sent = false
	_update_hud()
	_begin()

func _close() -> void:
	Bridge.send({"event": "close", "game": "carrera"})

func _finish() -> void:
	state = "end"
	var record := carrots > best
	hud["card"].visible = true
	hud["row"].visible = true
	hud["title"].text = T["end"]
	hud["body"].text = T["score"] % carrots
	hud["hint"].text = T["record"] if record else ""
	if record:
		best = carrots
	_update_hud()
	if not sent:
		sent = true
		Bridge.send({"event": "done", "game": "carrera", "score": carrots, "dist": int(dist)})

func _move(d: int) -> void:
	if state != "run":
		return
	lane = clampi(lane + d, 0, 2)

func _jump() -> void:
	if state == "run" and py <= 0.001:
		vy = JUMP_V

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k: int = event.keycode
		if state == "intro" and (k == KEY_SPACE or k == KEY_ENTER or k == KEY_UP):
			_begin()
		elif k == KEY_LEFT or k == KEY_A:
			_move(-1)
		elif k == KEY_RIGHT or k == KEY_D:
			_move(1)
		elif k == KEY_UP or k == KEY_W or k == KEY_SPACE:
			_jump()
	elif event is InputEventScreenTouch:
		if event.pressed:
			touching = true
			touch_start = event.position
		elif touching:
			touching = false
			if state == "intro":
				_begin()
				return
			var d: Vector2 = event.position - touch_start
			if d.length() < 30.0:
				var w := get_viewport().get_visible_rect().size.x
				if event.position.x < w / 3.0:
					_move(-1)
				elif event.position.x > w * 2.0 / 3.0:
					_move(1)
				else:
					_jump()
			elif abs(d.x) > abs(d.y):
				_move(1 if d.x > 0 else -1)
			elif d.y < 0:
				_jump()

# ---------------------------------------------------------------- bucle
func _speed() -> float:
	var base: float = 9.0 + minf(7.0, dist / 70.0)
	return base * (0.45 + 0.55 * (1.0 - clampf(stumble, 0.0, 1.0)))

var portrait := false

func _place_camera(k: float) -> void:
	var z := -dist
	# en vertical: más alta y mirando más hacia abajo (menos cielo, burro más grande abajo)
	var target := Vector3(px * 0.35, 4.4, z + 3.4) if portrait else Vector3(px * 0.35, 3.7, z + 6.2)
	cam.position = cam.position.lerp(target, k)
	cam.look_at(Vector3(px * 0.5, 0.2 if portrait else 0.9, z - (7.0 if portrait else 6.0)), Vector3.UP)

func _process(delta: float) -> void:
	delta = min(delta, 0.5 if params.get("auto", "") == "1" else 0.05)
	anim_t += delta
	if hud["pop"].modulate.a > 0.0:
		hud["pop"].modulate.a = max(0.0, hud["pop"].modulate.a - delta * 1.2)
		hud["pop"].position.y -= delta * 40.0
	if state == "count":
		count_t -= delta
		hud["big"].text = str(ceili(count_t)) if count_t > 0.0 else T["go"]
		if count_t <= -0.5:
			hud["big"].visible = false
			state = "run"
	var running := state == "run"
	if running and params.get("auto", "") == "1":
		_autopilot()
	if running:
		time_left -= delta
		if time_left <= 0.0:
			time_left = 0.0
			_finish()
		dist += _speed() * delta
		stumble = max(0.0, stumble - delta * 0.8)
	# jugador
	px = lerpf(px, lane_x(lane), min(1.0, delta * 12.0))
	vy -= GRAVITY * delta
	py = max(0.0, py + vy * delta)
	if py == 0.0:
		vy = 0.0
	donkey.position = Vector3(px, py, -dist)
	shadow.position = Vector3(px, 0.02, -dist)
	var sh := 1.0 / (1.0 + py * 0.6)
	shadow.scale = Vector3(0.5 * sh, 1, 0.95 * sh)
	donkey.rotation.z = (lane_x(lane) - px) * -0.12
	var gallop := anim_t * (12.0 if running else 3.0)
	var amp := 0.7 if running and py == 0.0 else (0.25 if py > 0.0 else 0.08)
	for i in legs.size():
		var ph := 0.0 if i == 0 or i == 3 else PI
		legs[i].rotation.x = sin(gallop + ph) * amp
	if running:
		donkey.position.y += abs(sin(gallop)) * 0.06
	donkey.visible = not (stumble > 0.5 and int(anim_t * 14.0) % 2 == 0)
	# mundo
	ground.position.z = -dist - 70.0
	road.position.z = -dist - 70.0
	hills.position.z = -dist
	while next_row < dist + 75.0:
		if next_row > 18.0:
			_spawn_row(next_row)
		next_row += clampf(10.5 - next_row / 260.0, 6.8, 10.5)
	while next_deco < dist + 80.0:
		_spawn_deco()
	for i in range(decos.size() - 1, -1, -1):
		if decos[i].position.z > -dist + 10.0:
			decos[i].queue_free()
			decos.remove_at(i)
	for i in range(objs.size() - 1, -1, -1):
		var o: Dictionary = objs[i]
		var n: Node3D = o["node"]
		if o["kind"] in ["carrot", "gold", "heart"]:
			n.rotation.y = anim_t * 2.5
			n.position.y = o["y"] + sin(anim_t * 3.0 + o["z"]) * 0.08
		if running and not o["taken"] and abs(o["z"] - dist) < 0.7 and o["lane"] == lane:
			_hit(o)
		if n.position.z > -dist + 8.0:
			n.queue_free()
			objs.remove_at(i)
	# en vertical (móvil) se mantiene el ancho: los tres carriles siempre caben
	var vs := get_viewport().get_visible_rect().size
	portrait = vs.x < vs.y
	if portrait:
		cam.keep_aspect = Camera3D.KEEP_WIDTH
		cam.fov = 62.0
	else:
		cam.keep_aspect = Camera3D.KEEP_HEIGHT
		cam.fov = 58.0
	_place_camera(min(1.0, delta * 6.0))
	if running:
		_update_hud()

## Piloto automático (solo pruebas): esquiva fardos y salta vallas y rocas.
func _autopilot() -> void:
	for o in objs:
		var ahead: float = o["z"] - dist
		if ahead < 0.5 or ahead > 4.0 or o["taken"] or o["lane"] != lane:
			continue
		if o["kind"] == "bale":
			for l in [1, 0, 2]:
				var blocked := false
				for q in objs:
					if q["lane"] == l and q["kind"] == "bale" and abs(q["z"] - o["z"]) < 1.0:
						blocked = true
				if not blocked:
					lane = l
					return
		elif o["kind"] in ["fence", "rock"] and ahead < 2.2:
			_jump()

func _hit(o: Dictionary) -> void:
	var kind: String = o["kind"]
	var n: Node3D = o["node"]
	match kind:
		"carrot", "gold", "heart":
			if abs(py - o["y"]) + 0.55 > 1.4:
				return
			var add: int = {"carrot": 1, "gold": 3, "heart": 5}[kind]
			carrots += add
			o["taken"] = true
			n.visible = false
			if add > 1:
				_pop("+%d" % add)
		"fence", "rock":
			if py > (0.5 if kind == "fence" else 0.45):
				return
			_stumble(o)
		"bale":
			_stumble(o)

func _stumble(o: Dictionary) -> void:
	o["taken"] = true
	if stumble > 0.3:
		return
	var lost := mini(3, carrots)
	carrots -= lost
	stumble = 1.4
	_pop(T["oops"] % lost)
