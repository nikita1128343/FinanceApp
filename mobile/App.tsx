import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { AddTransactionScreen } from './src/screens/AddTransactionScreen';
import { PinLockScreen } from './src/screens/PinLockScreen';
import { MainTabs } from './src/navigation/MainTabs';

const Stack = createNativeStackNavigator();

const RootNavigator = () => {
  const { user, isLoading } = useAuth();
  const { theme, isDark } = useTheme();
  const [pinUnlocked, setPinUnlocked] = useState(false);

  // После выхода из аккаунта сбрасываем разблокировку
  useEffect(() => {
    if (!user) setPinUnlocked(false);
  }, [user]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  // PIN-блокировка (ФТ.01): если у пользователя есть PIN и сессия не разблокирована
  if (user && user.hasPin && !pinUnlocked) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <PinLockScreen onUnlocked={() => setPinUnlocked(true)} />
      </>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer>
        <Stack.Navigator>
          {user ? (
            <>
              <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
              <Stack.Screen
                name="AddTransaction"
                component={AddTransactionScreen}
                options={{
                  title: 'Новая операция',
                  presentation: 'modal',
                  headerStyle: { backgroundColor: theme.background },
                  headerTitleStyle: { color: theme.text },
                }}
              />
            </>
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
              <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}