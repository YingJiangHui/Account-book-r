import Statistics from "views/Statistics";
import Detail from "views/Detail";
import RecordsItem from "views/RecordsItem";
import Mine from "views/Mine";
import AuthCallback from "views/AuthCallback";
import AiBookkeeping from "views/AiBookkeeping";

const route = [
  { path: "/detail", exact: true, component: Detail },
  { path: "/detail/record/:id", exact: true, component: RecordsItem },
  { path: "/statistics", exact: true, component: Statistics },
  { path: "/ai", exact: true, component: AiBookkeeping },
  { path: "/mine", exact: true, component: Mine },
  { path: "/auth/callback", exact: true, component: AuthCallback },
];

export default route;
