import Statistics from 'views/Statistics';
import Detail from 'views/Detail';
import RecordsItem from 'views/RecordsItem';
import Mine from 'views/Mine';

const route = [
  {path: '/detail', exact: true, component: Detail},
  {path: '/detail/record/:id', exact: true, component: RecordsItem},
  {path: '/statistics', exact: true, component: Statistics},
  {path: '/mine', exact: true, component: Mine},
];

export default route;
