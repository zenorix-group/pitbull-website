import React from 'react';
import sprite from './pbdSprite';

// The symbol sheet; rendered once per page by the header.
export function PbdSprite() {
  return <svg aria-hidden="true" focusable="false" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} xmlns="http://www.w3.org/2000/svg" dangerouslySetInnerHTML={{ __html: sprite }} />;
}

export default function Icon({ name, action = false, className = '', ...rest }) {
  return <svg aria-hidden="true" focusable="false" className={`icon${action ? ' action-icon' : ''}${className ? ` ${className}` : ''}`} {...rest}><use href={`#i-${name}`} /></svg>;
}
