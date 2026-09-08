import { getAuth } from '@react-native-firebase/auth';
import { getFirestore } from '@react-native-firebase/firestore';

// In Expo with React Native Firebase, initialization happens automatically
// based on the GoogleService-Info.plist and google-services.json files.

const auth = getAuth();
const firestore = getFirestore();

export { auth, firestore };
