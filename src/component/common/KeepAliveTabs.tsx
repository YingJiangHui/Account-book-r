import React, { useEffect, useMemo, useState } from "react";
import { matchPath, useLocation } from "react-router-dom";

export type AliveTab = {
  path: string;
  exact?: boolean;
  component: React.ComponentType;
};

type Props = {
  tabs: AliveTab[];
};

/**
 * 底部 Tab 页保活：访问过的 Tab 不卸载，仅隐藏。
 * 这样 Layout 主滚动区的 scrollTop、筛选状态都会在切回时保留。
 * 子路由（如账单详情）由外层 Switch 处理，激活时隐藏全部 Tab。
 */
const KeepAliveTabs: React.FC<Props> = ({ tabs }) => {
  const location = useLocation();
  const [mounted, setMounted] = useState<Record<string, boolean>>({});

  const activePath = useMemo(() => {
    for (const tab of tabs) {
      if (
        matchPath(location.pathname, {
          path: tab.path,
          exact: tab.exact !== false,
          strict: false,
        })
      ) {
        return tab.path;
      }
    }
    return null;
  }, [location.pathname, tabs]);

  useEffect(() => {
    if (!activePath) return;
    setMounted((prev) =>
      prev[activePath] ? prev : { ...prev, [activePath]: true },
    );
  }, [activePath]);

  return (
    <>
      {tabs.map((tab) => {
        const Comp = tab.component;
        const isActive = activePath === tab.path;
        const shouldRender = Boolean(mounted[tab.path] || isActive);
        if (!shouldRender) return null;
        return (
          <div
            key={tab.path}
            hidden={!isActive}
            style={{
              height: "100%",
              display: isActive ? "block" : "none",
            }}
          >
            <Comp />
          </div>
        );
      })}
    </>
  );
};

export default KeepAliveTabs;
