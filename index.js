/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import WhatsAppStatusSaver from './src/WhatsAppStatusSaver';

AppRegistry.registerComponent(appName, () => WhatsAppStatusSaver);
