import 'react-native';

declare module 'react-native' {
  interface ViewProps {
    className?: string;
  }
  interface TextProps {
    className?: string;
  }
  interface TouchableOpacityProps {
    className?: string;
  }
  interface ScrollViewProps {
    className?: string;
  }
  interface TextInputProps {
    className?: string;
  }
  interface ImagePropsBase {
    className?: string;
  }
  interface FlatListProps<ItemT> {
    className?: string;
  }
}

export interface AppTab {
    name: string;
    title: string;
    icon: any;
}

export interface UpcomingSubscription {
    id: string;
    icon: any;
    name: string;
    price: number;
    currency: string;
    daysLeft: number;
}

export interface Subscription {
    id: string;
    icon: any;
    name: string;
    plan: string;
    category: string;
    paymentMethod: string;
    status: string;
    startDate: string;
    price: number;
    currency: string;
    billing: string;
    renewalDate: string;
    color: string;
}

export interface UserProfile {
    id?: string;
    name?: string;
    email?: string;
    phone?: string;
    [key: string]: any;
}
