import React from 'react';
export default function Alphabet({ value, onChange }) {
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  return (<div className="alpha"><button type="button" className={!value ? 'on' : ''} onClick={() => onChange('')}>Tous</button>
    {L.map((l) => <button type="button" key={l} className={value === l ? 'on' : ''} onClick={() => onChange(l)}>{l}</button>)}</div>);
}
