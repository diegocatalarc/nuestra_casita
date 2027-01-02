import './expediente.css';
/** Una carta entera, en papel: se lee sin prisa y se desliza si no cabe. */
export default function LetterPage({ letter }) {
  return (
    <div className="exp-letter">
      <small>{letter.no}</small>
      {letter.body.map((p, i) => <p key={i} className={i ? '' : 'to'}>{p}</p>)}
      <p className="sign">{letter.sign}</p>
    </div>
  );
}
