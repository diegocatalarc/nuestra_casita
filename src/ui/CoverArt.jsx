import art from '../assets/portada.jpg';

/** La casita al atardecer, de fondo en la entrada, la creación de la casita y la carga (captura del propio juego: npm run portada). */
export default function CoverArt() { return <img className="cover-art" src={art} alt="" draggable={false} />; }
