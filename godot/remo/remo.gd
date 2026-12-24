extends "res://mini.gd"
## «Remar juntos»: un bote y dos remos, uno para cada persona. 70 segundos río abajo recogiendo nenúfares.
## Quien invita (role=a, remo izquierdo) lleva la simulación y la manda; quien acepta (role=b, remo derecho) manda sus remadas.
## Un remo solo hace girar el bote; los dos a la vez lo lanzan recto y rápido.

const RUN_TIME := 70.0
const HALF := 5.2              # medio ancho navegable
const COOLDOWN := 0.36
const SYNC := 0.45             # margen para contar como «a la vez» (incluye el retraso de la red)

var T: Dictionary = {}
var role := "a"
var host := true
var solo := false              # solo pruebas: la misma ventana mueve los dos remos
var auto := false
var state := "wait"            # wait · count · run · end
var round_n := 0
var count_t := 0.0
var time_left := RUN_TIME
var run_time := RUN_TIME
var x := 0.0
var dist := 0.0
var yaw := 0.0
var turn := 0.0
var speed := 0.0
var score := 0
var best := 0
var streak := 0
var bump := 0.0
var strokes := {"a": 0, "b": 0}     # remadas de esta ronda
var last_at := {"a": -9.0, "b": -9.0}
var paired := {"a": true, "b": true} # esa remada ya se ha emparejado con la otra
var swing := {"a": 0.0, "b": 0.0}
var my_strokes := 0                 # total de la sesión (lo que se manda)
var peer_seen := false
var peer_strokes := -1
var taken: Array = []
var net_t := 0.0
var net_age := 0.0
var tgt := {"x": 0.0, "z": 0.0, "y": 0.0, "v": 0.0}
var clock := 0.0
var auto_t := 0.0

var rng := RandomNumberGenerator.new()
var drng := RandomNumberGenerator.new()
var items: Array = []               # {node, kind, x, z, i, taken}
var decos: Array = []
var item_n := 0
var next_row := 16.0
var path_x := 0.0
var next_deco := -10.0

var boat: Node3D
var oars := {}
var rowers := {}
var water: MeshInstance3D
var banks: Node3D
var ripples: Array = []
var cam: Camera3D
var hud := {}
var portrait := false

const TEXTS := {
	"es": {
		"title": "Remar juntos", "left": "Tu remo: el izquierdo", "right": "Tu remo: el derecho",
		"intro": "Toca la pantalla (o pulsa espacio) para dar una remada.\nSi remáis a la vez, el bote va recto y rápido.\nSi rema solo uno, el bote gira: tu remo lo lleva hacia la %s.",
		"to_right": "derecha", "to_left": "izquierda",
		"wait": "Esperando a %s…", "score": "Flores", "time": "Tiempo", "best": "Récord",
		"sync": "¡A la vez!", "combo": "¡A la vez! ×%d", "oops": "¡Uy! -%d", "go": "¡A remar!",
		"end": "¡Llegasteis!", "result": "%d flores", "record": "¡Nuevo récord de la pareja!",
		"again": "Otra vez", "back": "Volver a la casita", "guest": "%s puede empezar otra", "mate": "Tu pareja",
	},
	"en": {
		"title": "Row together", "left": "Your oar: the left one", "right": "Your oar: the right one",
		"intro": "Tap the screen (or press space) to take a stroke.\nRow at the same time and the boat goes straight and fast.\nIf only one rows, the boat turns: your oar takes it to the %s.",
		"to_right": "right", "to_left": "left",
		"wait": "Waiting for %s…", "score": "Flowers", "time": "Time", "best": "Record",
		"sync": "Together!", "combo": "Together! ×%d", "oops": "Oops! -%d", "go": "Row!",
		"end": "You made it!", "result": "%d flowers", "record": "New couple record!",
		"again": "Again", "back": "Back home", "guest": "%s can start another one", "mate": "Your partner",
	},
}

func _ready() -> void:
	T = TEXTS.get(params.get("lang", "es"), TEXTS["es"])
	role = "b" if params.get("role", "a") == "b" else "a"
	host = role == "a"
	auto = params.get("auto", "") == "1"
	solo = params.get("solo", "") == "1"
	best = int(params.get("best", "0"))
	run_time = float(params.get("time", str(RUN_TIME)))
	time_left = run_time
	_build_world()
	_build_boat()
	_build_hud()
	_reset_river()
	_place_camera(1.0)
	Bridge.listen(_on_net)
	Bridge.send({"event": "ready", "game": "remo"})
	if solo:
		_begin()

func mate() -> String:
	var n := str(params.get("mate", ""))
	return n if n != "" else T["mate"]

# ---------------------------------------------------------------- mundo
func _build_world() -> void:
	build_sky()
	var wp := PlaneMesh.new()
	wp.size = Vector2(HALF * 2.0 + 3.4, 240)
	water = part(self, wp, "#74bfd6", Vector3(0, 0, -80))
	banks = Node3D.new()
	add_child(banks)
	for sx in [-1.0, 1.0]:
		part(banks, box(40, 0.7, 240), "#8cc46a", Vector3(sx * (HALF + 21.3), 0.0, -80))
		part(banks, box(0.8, 0.45, 240), "#dcc99f", Vector3(sx * (HALF + 1.2), 0.0, -80))
	for i in 9:
		var hx: float = (-1.0 if i % 2 == 0 else 1.0) * (20.0 + i * 5.0)
		var h := part(banks, ball(1.0, 12), ["#9cc27e", "#a9cf8a", "#8fb873"][i % 3], Vector3(hx, -2.0, -80.0 - (i % 4) * 12.0))
		h.scale = Vector3(14.0 + i * 2.0, 7.0 + (i % 3) * 2.5, 10.0)
	for i in 26: # brillos del agua: se reciclan por delante
		var r := part(self, box(randf_range(0.5, 1.5), 0.01, 0.07), "#a9dcea", Vector3(randf_range(-HALF, HALF), 0.02, -randf_range(-6.0, 60.0)))
		ripples.append(r)
	cam = Camera3D.new()
	cam.fov = 58
	add_child(cam)

func _colors(key: String, fallback: Array) -> Array:
	var c := str(params.get(key, "")).split(",", false)
	return Array(c).map(func(h): return "#" + str(h)) if c.size() == 3 else fallback

func _build_boat() -> void:
	boat = Node3D.new()
	add_child(boat)
	blob(boat, 1.0, Vector3(0, -0.005, 0)).scale = Vector3(1.05, 1, 1.75)
	part(boat, box(1.5, 0.3, 2.3), "#b9794a", Vector3(0, 0.2, 0))
	part(boat, box(1.26, 0.06, 2.1), "#8a5636", Vector3(0, 0.34, 0))
	for sx in [-1.0, 1.0]:
		part(boat, box(0.14, 0.32, 2.4), "#d49a63", Vector3(sx * 0.75, 0.38, 0))
		part(boat, box(0.12, 0.3, 1.0), "#d49a63", Vector3(sx * 0.4, 0.4, -1.52), Vector3(0, -sx * 0.95, 0))
	part(boat, box(1.5, 0.34, 0.14), "#d49a63", Vector3(0, 0.4, 1.16))
	part(boat, box(0.9, 0.26, 0.7), "#b9794a", Vector3(0, 0.2, -1.4))
	part(boat, box(1.4, 0.1, 0.45), "#e88aa6", Vector3(0, 0.52, 0.25))
	var looks := {"a": _colors("ca", ["#f5c39b", "#6b3f24", "#e58a8a"]), "b": _colors("cb", ["#e0a97c", "#2b1d16", "#8fb8de"])}
	for k in ["a", "b"]:
		var sx := -1.0 if k == "a" else 1.0
		var p := Node3D.new()
		p.position = Vector3(sx * 0.36, 0.56, 0.25)
		boat.add_child(p)
		var c: Array = looks[k]
		part(p, cyl(0.17, 0.24, 0.46), c[2], Vector3(0, 0.23, 0))
		part(p, ball(0.31, 12), c[0], Vector3(0, 0.7, -0.03))
		var hair := part(p, ball(0.34, 12), c[1], Vector3(0, 0.76, 0.05))
		hair.scale = Vector3(1, 0.95, 0.95)
		part(p, box(0.12, 0.12, 0.4), c[2], Vector3(sx * 0.2, 0.32, -0.2), Vector3(-0.3, 0, 0))
		part(p, ball(0.08, 8), c[0], Vector3(sx * 0.24, 0.26, -0.42))
		rowers[k] = p
		var pivot := Node3D.new()
		pivot.position = Vector3(sx * 0.8, 0.62, -0.1)
		boat.add_child(pivot)
		var shaft := part(pivot, cyl(0.045, 0.045, 1.9, 6), "#e7c98f", Vector3(sx * 0.5, 0, 0), Vector3(0, 0, PI / 2))
		shaft.name = "shaft"
		part(pivot, box(0.5, 0.05, 0.24), "#e88aa6" if k == role else "#fff3e6", Vector3(sx * 1.55, 0, 0))
		oars[k] = pivot
	# flecha rosa sobre tu personaje
	var mk := part(rowers[role], cyl(0.13, 0.0, 0.22, 6), "#e88aa6", Vector3(0, 1.3, 0))
	hud["mark"] = mk

# ---------------------------------------------------------------- río: igual en las dos pantallas (misma semilla, mismo orden)
func _reset_river() -> void:
	for o in items:
		o["node"].queue_free()
	items.clear()
	for d in decos:
		d.queue_free()
	decos.clear()
	rng.seed = Bridge.seed_of("remo" + str(params.get("seed", "nc")) + "-" + str(round_n))
	drng.seed = rng.seed + 7
	item_n = 0
	next_row = 16.0
	path_x = 0.0
	next_deco = -10.0
	taken.clear()

func _spawn_row() -> void:
	# el camino de flores serpentea: para seguirlo hay que dejar remar al remo adecuado
	path_x = clampf(path_x + rng.randf_range(-2.6, 2.6), -HALF + 1.2, HALF - 1.2)
	var r := rng.randf()
	_add("gold" if r < 0.12 else ("heart" if r < 0.17 else "lily"), path_x, next_row)
	if rng.randf() < 0.45 and next_row > 30.0:
		var rx := path_x + (3.2 if path_x < 0.0 else -3.2) + rng.randf_range(-0.6, 0.6)
		_add("rock" if rng.randf() < 0.6 else "log", rx, next_row + rng.randf_range(-1.0, 1.0))
	next_row += 5.0

func _add(kind: String, ix: float, z: float) -> void:
	var n := Node3D.new()
	n.position = Vector3(ix, 0.02, -z)
	add_child(n)
	match kind:
		"lily", "gold":
			part(n, cyl(0.62, 0.62, 0.05, 9), "#5aa64a", Vector3(0, 0.02, 0))
			var c := "#ffd75e" if kind == "gold" else "#f7a8c4"
			for k in 6:
				var a := k * TAU / 6.0
				part(n, ball(0.17, 6), c, Vector3(cos(a) * 0.23, 0.2, sin(a) * 0.23)).scale = Vector3(1, 1.3, 1)
			part(n, ball(0.13, 6), "#fff3c4", Vector3(0, 0.27, 0))
		"heart":
			var h := Node3D.new()
			n.add_child(h)
			part(h, ball(0.24), "#ff6f9a", Vector3(-0.15, 0.72, 0))
			part(h, ball(0.24), "#ff6f9a", Vector3(0.15, 0.72, 0))
			part(h, cyl(0.35, 0.0, 0.46, 8), "#ff6f9a", Vector3(0, 0.42, 0))
			part(n, cyl(0.4, 0.4, 0.05, 9), "#5aa64a", Vector3(0, 0.02, 0))
		"rock":
			part(n, cyl(1.0, 1.0, 0.02, 12), "#a9dcea", Vector3.ZERO)
			part(n, ball(0.75, 7), "#a6a29c", Vector3(0, 0.12, 0))
			part(n, ball(0.45, 6), "#bdb9b2", Vector3(0.45, 0.1, 0.2))
		"log":
			part(n, cyl(0.26, 0.26, 2.0, 8), "#8a5f3f", Vector3(0, 0.12, 0), Vector3(0, 0.3, PI / 2))
			part(n, cyl(0.27, 0.27, 0.05, 8), "#e2bd8b", Vector3(0.96, 0.12, -0.3), Vector3(0, 0.3, PI / 2))
	items.append({"node": n, "kind": kind, "x": ix, "z": z, "i": item_n, "taken": false})
	item_n += 1

func _spawn_deco() -> void:
	for side in [-1.0, 1.0]:
		var n := Node3D.new()
		var near := drng.randf() < 0.4
		n.position = Vector3(side * (HALF + (1.0 if near else drng.randf_range(2.4, 11.0))), 0.2 if near else 0.35, -next_deco - drng.randf_range(0, 1.5))
		add_child(n)
		if near:
			for k in 4: # juncos
				var h := drng.randf_range(0.7, 1.2)
				var q := Vector3(drng.randf_range(-0.3, 0.3), h / 2.0, drng.randf_range(-0.4, 0.4))
				part(n, box(0.05, h, 0.05), "#5f9e4f", q)
				part(n, cyl(0.07, 0.07, 0.24, 6), "#8a5f3f", q + Vector3(0, h / 2.0, 0))
		else:
			var h := drng.randf_range(1.6, 2.9)
			var pink := drng.randf() < 0.25
			blob(n, h * 0.4)
			part(n, cyl(0.1, 0.14, h * 0.5, 6), "#7a5236", Vector3(0, h * 0.25, 0))
			if pink:
				part(n, ball(h * 0.38, 8), "#f4b6c8", Vector3(0, h * 0.75, 0))
			else:
				var green: String = ["#5f9e4f", "#6cae55", "#4f8f4a"][drng.randi_range(0, 2)]
				part(n, cyl(0.0, h * 0.38, h * 0.75, 7), green, Vector3(0, h * 0.7, 0))
				part(n, cyl(0.0, h * 0.3, h * 0.6, 7), green, Vector3(0, h * 1.02, 0))
		decos.append(n)
	next_deco += drng.randf_range(1.6, 3.0)

# ---------------------------------------------------------------- interfaz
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
	for k in ["score", "time", "best"]:
		var p := PanelContainer.new()
		p.add_theme_stylebox_override("panel", _panel_style("#fff7efe6", 18))
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		bar.add_child(p)
		hud[k] = _label(p, 24)

	var foot := PanelContainer.new()
	foot.add_theme_stylebox_override("panel", _panel_style("#fff7efe6", 18))
	foot.mouse_filter = Control.MOUSE_FILTER_IGNORE
	foot.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	foot.grow_horizontal = Control.GROW_DIRECTION_BOTH
	foot.grow_vertical = Control.GROW_DIRECTION_BEGIN
	foot.offset_bottom = -18
	root.add_child(foot)
	_label(foot, 24, "#b0506e").text = T["left"] if role == "a" else T["right"]
	hud["foot"] = foot

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(center)
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _panel_style("#fff7eff2", 28))
	card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	center.add_child(card)
	hud["card"] = card
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	card.add_child(col)
	hud["title"] = _label(col, 44, "#b0506e")
	hud["title"].text = T["title"]
	hud["body"] = _label(col, 22)
	hud["body"].autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud["body"].custom_minimum_size = Vector2(520, 0)
	hud["body"].text = T["intro"] % (T["to_right"] if role == "a" else T["to_left"])
	hud["hint"] = _label(col, 24, "#b0506e")
	hud["hint"].text = T["wait"] % mate()
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 16)
	col.add_child(row)
	hud["again"] = _button(row, T["again"], false, _begin)
	hud["back"] = _button(row, T["back"], true, func(): Bridge.send({"event": "close", "game": "remo"}))
	hud["row"] = row
	row.visible = false

	hud["big"] = _label(root, 110, "#ffffff")
	hud["big"].add_theme_color_override("font_outline_color", Color("#e88aa6"))
	hud["big"].add_theme_constant_override("outline_size", 18)
	hud["big"].set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	hud["big"].offset_top = 90
	hud["big"].visible = false
	hud["pop"] = _label(root, 38, "#ffffff")
	hud["pop"].add_theme_color_override("font_outline_color", Color("#d0607e"))
	hud["pop"].add_theme_constant_override("outline_size", 12)
	hud["pop"].set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	hud["pop"].modulate.a = 0.0
	_update_hud()

func _update_hud() -> void:
	hud["score"].text = "%s  %d" % [T["score"], score]
	hud["time"].text = "%s  %d" % [T["time"], ceili(maxf(time_left, 0.0))]
	hud["best"].text = "%s  %d" % [T["best"], best]

func _pop(text: String) -> void:
	hud["pop"].text = text
	hud["pop"].modulate.a = 1.4
	hud["pop"].offset_top = get_viewport().get_visible_rect().size.y * 0.3

# ---------------------------------------------------------------- flujo
## Empieza una ronda (solo quien invita; la otra pantalla la sigue).
func _begin() -> void:
	if not host or state == "count" or state == "run":
		return
	round_n += 1
	_start_round()

func _start_round() -> void:
	x = 0.0
	dist = 0.0
	yaw = 0.0
	turn = 0.0
	speed = 0.0
	score = 0
	streak = 0
	bump = 0.0
	time_left = run_time
	strokes = {"a": 0, "b": 0}
	last_at = {"a": -9.0, "b": -9.0}
	paired = {"a": true, "b": true}
	tgt = {"x": 0.0, "z": 0.0, "y": 0.0, "v": 0.0}
	_reset_river()
	state = "count"
	count_t = 1.0 if auto else 6.0 # da tiempo a leer cómo se rema
	hud["row"].visible = false
	hud["card"].visible = true
	hud["title"].text = T["title"]
	hud["body"].text = T["intro"] % (T["to_right"] if role == "a" else T["to_left"])
	hud["hint"].text = ""
	_update_hud()

func _finish() -> void:
	state = "end"
	time_left = 0.0
	hud["big"].visible = false
	hud["card"].visible = true
	hud["title"].text = T["end"]
	hud["body"].text = T["result"] % score
	var record := score > best
	hud["hint"].text = T["record"] if record else ("" if host else T["guest"] % mate())
	best = maxi(best, score)
	hud["row"].visible = true
	hud["again"].visible = host
	_update_hud()
	Bridge.send({"event": "done", "game": "remo", "score": score, "dist": int(dist)})

# ---------------------------------------------------------------- red
func _on_net(d: Dictionary) -> void:
	peer_seen = true
	if host:
		var n := int(d.get("n", 0))
		if peer_strokes >= 0 and n > peer_strokes and state == "run":
			_stroke("b")
		peer_strokes = n
		return
	var g := int(d.get("g", 0))
	if g == 0:
		return
	if g != round_n:
		round_n = g
		_start_round()
	count_t = float(d.get("c", 0.0)) if state == "count" else count_t
	time_left = float(d.get("t", 0.0))
	tgt = {"x": float(d.get("x", 0.0)), "z": float(d.get("z", 0.0)), "y": float(d.get("y", 0.0)), "v": float(d.get("v", 0.0))}
	net_age = 0.0
	var na := int(d.get("na", 0))
	if na > strokes["a"]:
		swing["a"] = 1.0
	strokes["a"] = na
	var s := int(d.get("s", 0))
	if s < score:
		_pop(T["oops"] % (score - s))
	score = s
	var sy := int(d.get("sy", 0))
	if sy > streak:
		_pop(T["combo"] % sy if sy > 1 else T["sync"])
	streak = sy
	for i in d.get("k", []):
		for o in items:
			if o["i"] == int(i) and not o["taken"]:
				o["taken"] = true
				o["node"].visible = o["kind"] in ["rock", "log"]
	var st := str(d.get("p", ""))
	if st == "run" and state == "count":
		_go()
	elif st == "end" and state in ["run", "count"]:
		_finish()

func _send_net() -> void:
	var d := {}
	if host:
		d = {"g": round_n, "p": state, "c": snappedf(count_t, 0.01), "t": snappedf(time_left, 0.01), "x": snappedf(x, 0.01), "z": snappedf(dist, 0.01),
			"y": snappedf(yaw, 0.001), "v": snappedf(speed, 0.01), "s": score, "na": strokes["a"], "sy": streak, "k": taken.slice(-8)}
	else:
		d = {"n": my_strokes}
	Bridge.send({"event": "net", "game": "remo", "d": d})

# ---------------------------------------------------------------- remar
func _go() -> void:
	state = "run"
	hud["card"].visible = false
	hud["big"].visible = true
	hud["big"].text = T["go"]

func _press() -> void:
	if state != "run" or clock - last_at[role] < COOLDOWN:
		return
	my_strokes += 1
	if host:
		_stroke(role)
	else: # se ve al momento; el efecto en el bote lo calcula la otra pantalla
		last_at[role] = clock
		swing[role] = 1.0

func _stroke(k: String) -> void:
	var other := "b" if k == "a" else "a"
	strokes[k] += 1
	swing[k] = 1.0
	speed += 1.25
	turn += 0.95 if k == "a" else -0.95 # el remo izquierdo empuja la proa hacia la derecha
	if not paired[other] and clock - last_at[other] < SYNC:
		paired[other] = true
		paired[k] = true
		speed += 1.1
		turn = 0.0
		yaw *= 0.7
		streak += 1
		_pop(T["combo"] % streak if streak > 1 else T["sync"])
	else:
		if not paired[k]:
			streak = 0
		paired[k] = false
	last_at[k] = clock

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode in [KEY_SPACE, KEY_ENTER, KEY_UP, KEY_W, KEY_LEFT, KEY_RIGHT, KEY_A, KEY_D]:
			_press()
	elif event is InputEventScreenTouch and event.pressed:
		_press()

## Piloto automático (solo pruebas): rema a compás y deja de remar el lado que alejaría de la siguiente flor.
func _autopilot(delta: float) -> void:
	auto_t -= delta
	if auto_t > 0.0:
		return
	auto_t = 0.62
	var want := 0.0
	for o in items:
		if o["z"] > dist + 2.0 and not o["taken"] and o["kind"] in ["lily", "gold", "heart"]:
			want = atan2(o["x"] - x, o["z"] - dist) - yaw
			break
	for k in (["a", "b"] if solo else [role]):
		if (k == "a" and want > -0.12) or (k == "b" and want < 0.12):
			if solo:
				_stroke(k)
			else:
				_press()

# ---------------------------------------------------------------- bucle
func _simulate(delta: float) -> void:
	time_left -= delta
	bump = maxf(0.0, bump - delta)
	speed = maxf(1.1, speed * exp(-0.62 * delta)) # la corriente siempre empuja un poco
	speed = minf(speed, 9.5)
	turn *= exp(-2.6 * delta)
	yaw = clampf(yaw + turn * delta - yaw * 0.45 * delta, -0.75, 0.75)
	x += sin(yaw) * speed * delta
	dist += cos(yaw) * speed * delta
	if absf(x) > HALF - 0.5: # orilla: rebote suave
		x = signf(x) * (HALF - 0.5)
		yaw = -signf(x) * 0.12
		turn = 0.0
		speed *= 0.6
	for o in items:
		if o["taken"] or absf(o["z"] - dist) > 1.3:
			continue
		var gap := absf(o["x"] - x)
		match o["kind"]:
			"lily", "gold", "heart":
				if gap < 1.25:
					var add: int = {"lily": 1, "gold": 3, "heart": 5}[o["kind"]]
					score += add
					o["taken"] = true
					o["node"].visible = false
					taken.append(o["i"])
					if add > 1:
						_pop("+%d" % add)
			_:
				if gap < 1.2 and bump <= 0.0:
					o["taken"] = true
					taken.append(o["i"])
					bump = 1.0
					speed *= 0.3
					streak = 0
					var lost := mini(2, score)
					score -= lost
					_pop(T["oops"] % lost)
	if time_left <= 0.0:
		_finish()

func _place_camera(k: float) -> void:
	var target := Vector3(x * 0.6, 5.0, -dist + 4.6) if portrait else Vector3(x * 0.6, 3.9, -dist + 5.6)
	cam.position = cam.position.lerp(target, k)
	cam.look_at(Vector3(x * 0.7, 0.3, -dist - 4.5), Vector3.UP)

func _process(delta: float) -> void:
	delta = minf(delta, 0.4 if auto else 0.1)
	clock += delta
	if host and state == "wait" and peer_seen:
		_begin()
	if state == "count":
		count_t -= delta
		hud["hint"].text = str(maxi(1, ceili(count_t)))
		if host and count_t <= 0.0:
			_go()
	if state == "run":
		if auto:
			_autopilot(delta)
		if host:
			_simulate(delta)
		else: # avanza con la última velocidad conocida y se corrige con suavidad
			net_age = minf(net_age + delta, 0.6)
			var q := minf(1.0, delta * 9.0)
			yaw = lerpf(yaw, tgt["y"], q)
			x = lerpf(x, tgt["x"] + sin(tgt["y"]) * tgt["v"] * net_age, q)
			dist = maxf(dist, lerpf(dist, tgt["z"] + cos(tgt["y"]) * tgt["v"] * net_age, q))
		if run_time - time_left > 1.2:
			hud["big"].visible = false
		_update_hud()
	net_t -= delta
	if net_t <= 0.0:
		net_t = 0.1
		_send_net()
	_draw_scene(delta)

func _draw_scene(delta: float) -> void:
	if hud["pop"].modulate.a > 0.0:
		hud["pop"].modulate.a = maxf(0.0, hud["pop"].modulate.a - delta * 1.3)
		hud["pop"].offset_top -= delta * 40.0
	boat.position = Vector3(x, sin(clock * 1.8) * 0.03, -dist)
	boat.rotation = Vector3(sin(clock * 1.4) * 0.02, -yaw, sin(clock * 1.1) * 0.025 + (sin(clock * 30.0) * 0.06 if bump > 0.6 else 0.0))
	hud["mark"].position.y = 1.3 + sin(clock * 4.0) * 0.06
	for k in ["a", "b"]:
		var sx := -1.0 if k == "a" else 1.0
		swing[k] = maxf(0.0, swing[k] - delta * 2.4)
		var p: float = 1.0 - swing[k] # 0 → 1 a lo largo de la remada
		var active: bool = swing[k] > 0.0
		# pala delante → dentro del agua → atrás → vuelve por el aire
		oars[k].rotation = Vector3(0, sx * (cos(p * TAU) * 0.55 if active else 0.3), sx * ((-0.42 if p < 0.55 else 0.12) if active else -0.16))
		rowers[k].rotation.x = (-sin(p * TAU) * 0.22) if active else 0.0
	water.position.z = -dist - 80.0
	banks.position.z = -dist
	for r in ripples:
		if r.position.z > -dist + 8.0:
			r.position = Vector3(randf_range(-HALF, HALF), 0.02, -dist - randf_range(45.0, 62.0))
	while next_row < dist + 70.0:
		_spawn_row()
	while next_deco < dist + 75.0:
		_spawn_deco()
	for i in range(decos.size() - 1, -1, -1):
		if decos[i].position.z > -dist + 10.0:
			decos[i].queue_free()
			decos.remove_at(i)
	for i in range(items.size() - 1, -1, -1):
		var n: Node3D = items[i]["node"]
		if items[i]["kind"] in ["lily", "gold", "heart"]:
			n.rotation.y = clock * 0.6 + items[i]["z"]
		if n.position.z > -dist + 12.0:
			n.queue_free()
			items.remove_at(i)
	var vs := get_viewport().get_visible_rect().size
	portrait = vs.x < vs.y
	cam.keep_aspect = Camera3D.KEEP_WIDTH if portrait else Camera3D.KEEP_HEIGHT
	cam.fov = 60.0 if portrait else 56.0
	_place_camera(minf(1.0, delta * 6.0))
