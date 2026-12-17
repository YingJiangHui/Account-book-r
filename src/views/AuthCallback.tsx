import React, { useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import Layout from "component/common/Layout";
import { completeLogtoLoginFromUrl } from "lib/sync";

const AuthCallback = () => {
  const history = useHistory();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await completeLogtoLoginFromUrl();
        if (!cancelled) history.replace("/mine");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "登录失败");
        }
        throw err;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [history]);

  return (
    <Layout>
      <div className="space-y-3 p-6 text-sm">
        {error ? (
          <>
            <p className="text-[#b54a3c]">{error}</p>
            <button
              type="button"
              className="underline"
              onClick={() => history.replace("/mine")}
            >
              返回我的
            </button>
          </>
        ) : (
          <p className="text-muted">正在完成登录…</p>
        )}
      </div>
    </Layout>
  );
};

export default AuthCallback;
