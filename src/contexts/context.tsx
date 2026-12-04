import {createContext} from 'react';
import {AppStore} from 'hooks/useAppStore';

const Context = createContext<AppStore>({} as AppStore);

export default Context;
