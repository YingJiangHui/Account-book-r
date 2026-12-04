import React from 'react';
import {HashRouter} from 'react-router-dom';
import 'reset.scss';
import Routes from 'component/common/Routes';

export default function App() {
  const Router: any = HashRouter;
  const AppRoutes: any = Routes;
  return (
    <Router>
      <AppRoutes />
    </Router>
  );
}
