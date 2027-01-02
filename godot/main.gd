extends Node
## Punto de entrada: elige el minijuego según ?game= en la URL (web) o el primero por defecto.

const GAMES := {
	"carrera": "res://carrera/carrera.gd",
	"remo": "res://remo/remo.gd",
}

func _ready() -> void:
	var Bridge = preload("res://bridge.gd")
	var params: Dictionary = Bridge.params()
	var id: String = params.get("game", "carrera")
	if not GAMES.has(id):
		id = "carrera"
	var game = load(GAMES[id]).new()
	game.params = params
	add_child(game)
