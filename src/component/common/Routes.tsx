import React, { useEffect } from "react";
import { Redirect, Route, Switch, withRouter } from "react-router-dom";
import routeData from "route/route";
import NotFound from "views/NotFound";
import "style/animation.scss";
import Context from "contexts/context";
import useAppStore from "hooks/useAppStore";
import KeepAliveTabs, { AliveTab } from "component/common/KeepAliveTabs";
import { runAutoPull } from "lib/sync";

const TAB_PATHS = new Set(["/detail", "/statistics", "/ai", "/mine"]);

const Routes = () => {
  const store = useAppStore();

  const tabRoutes: AliveTab[] = routeData
    .filter((item) => item.path && TAB_PATHS.has(item.path) && item.component)
    .map((item) => ({
      path: item.path as string,
      exact: item.exact,
      component: item.component as React.ComponentType,
    }));

  const stackRoutes = routeData.filter(
    (item) => item.path && !TAB_PATHS.has(item.path),
  );

  useEffect(() => {
    const pull = () => {
      void runAutoPull().catch((error) => {
        console.error(error);
        throw error;
      });
    };
    pull();
    const onVisible = () => {
      if (document.visibilityState === "visible") pull();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <Context.Provider value={store}>
      <div style={{ height: "100%" }}>
        <KeepAliveTabs tabs={tabRoutes} />
        <Switch>
          {stackRoutes.map(({ path, component, exact }) => (
            <Route key={path} path={path} component={component} exact={exact} />
          ))}
          <Route exact path="/">
            <Redirect to="/detail" />
          </Route>
          <Route
            path="*"
            render={({ location }) => {
              const isTab = tabRoutes.some(
                (tab) =>
                  location.pathname === tab.path ||
                  (tab.exact === false &&
                    location.pathname.startsWith(tab.path)),
              );
              if (isTab || TAB_PATHS.has(location.pathname)) {
                return null;
              }
              return <NotFound />;
            }}
          />
        </Switch>
      </div>
    </Context.Provider>
  );
};

export default withRouter(Routes);
