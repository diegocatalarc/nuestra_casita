shader_type spatial;
// Mismo aspecto que la casita: tres tonos de luz y color en los vértices (guardado a 0,7; tools/blender/minis.py).
render_mode world_vertex_coords, specular_disabled;
#include "res://curva.gdshaderinc"
uniform vec3 tinte : source_color = vec3(1.0); // solo donde el alfa del vértice es 1
uniform float base = 0.7;
uniform float luz = 0.0;      // brillo propio
uniform float parpadeo = 0.0; // destello blanco al recibir un golpe
void vertex() { VERTEX = doblar(VERTEX, CAMERA_POSITION_WORLD); }
void fragment() {
	// Compatibility muestra los colores tal cual: los de los modelos (lineales) se pasan aquí a sRGB
	vec3 c = pow(COLOR.rgb / base, vec3(0.4545)) * mix(vec3(1.0), tinte, COLOR.a);
	ALBEDO = mix(c, vec3(1.0), parpadeo);
	EMISSION = c * luz;
	ROUGHNESS = 1.0;
}
void light() {
	float n = dot(NORMAL, LIGHT);
	float k = 0.36 + 0.34 * smoothstep(-0.12, 0.02, n) + 0.3 * smoothstep(0.42, 0.56, n);
	DIFFUSE_LIGHT += k * ATTENUATION * LIGHT_COLOR / PI;
}
