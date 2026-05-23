import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

function TabDot({ color, focused }: { color: string; focused: boolean }) {
  return (
    <View
      style={{
        width: focused ? 24 : 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: focused ? color : '#cbd5e1',
      }}
    />
  );
}

export default function TabsLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: '#4f46e5',
          tabBarInactiveTintColor: '#94a3b8',
          tabBarStyle: {
            borderTopColor: '#e2e8f0',
            backgroundColor: '#fff',
            height: 64,
            paddingBottom: 10,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="dashboard"
          options={{
            title: 'Home',
            tabBarIcon: ({ focused }) => <TabDot color="#4f46e5" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="quotations"
          options={{
            title: 'Quotes',
            tabBarIcon: ({ focused }) => <TabDot color="#4f46e5" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="invoices"
          options={{
            title: 'Invoices',
            tabBarIcon: ({ focused }) => <TabDot color="#2563eb" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="products"
          options={{
            title: 'Products',
            tabBarIcon: ({ focused }) => <TabDot color="#d97706" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="receipts"
          options={{
            title: 'Receipts',
            tabBarIcon: ({ focused }) => <TabDot color="#16a34a" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="clients"
          options={{
            title: 'Clients',
            tabBarIcon: ({ focused }) => <TabDot color="#7c3aed" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            href: null,
          }}
        />
      </Tabs>
    </>
  );
}
