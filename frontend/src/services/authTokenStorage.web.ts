import AsyncStorage from '@react-native-async-storage/async-storage';

export const getItemAsync = AsyncStorage.getItem;
export const setItemAsync = AsyncStorage.setItem;
export const deleteItemAsync = AsyncStorage.removeItem;
