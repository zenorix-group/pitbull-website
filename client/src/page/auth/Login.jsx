import React from 'react';
import PitbullAuth from './PitbullAuth';

export default function Login({ admin = false }) { return <PitbullAuth admin={admin} />; }
