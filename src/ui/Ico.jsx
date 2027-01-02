// Iconos del menú: objetos del Valle hechos con Blender (tools/blender/menu.py). Aquí no se usan emojis.
const URLS = import.meta.glob('../assets/menu/*.webp', { eager: true, query: '?url', import: 'default' });
export const icoUrl = (id) => URLS[`../assets/menu/${id}.webp`];
export const Ico = ({ id, className = '' }) => <img className={`ico ${className}`} src={icoUrl(id)} alt="" draggable={false} />;
