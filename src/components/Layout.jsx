import React from 'react';
import { Navigation } from './Navigation';
import { useLenis } from '../hooks/useLenis';
import '../styles/global.css';
import './Layout.css';

export const Layout = ({ children }) => {
  useLenis();

  return (
    <div className="site-wrapper">
      <Navigation />
      <main>{children}</main>
    </div>
  );
};
