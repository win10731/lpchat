# LPChat - WhatsApp-style Chat App

A fully functional chat application with black and white gradient design, smooth animations, and Albanian language support. Built with HTML, CSS, JavaScript, and Supabase.

## Features

- 🔐 **Authentication**: Sign up/Sign in with Supabase Auth
- 💬 **Real-time Chat**: WhatsApp-style messaging interface
- 🌍 **Multi-language**: English and Albanian support
- 👥 **Contact List**: User presence and online status
- ⚙️ **Settings**: Profile management and account settings
- 🎨 **Beautiful UI**: Black and white gradient with smooth animations
- 📱 **Responsive**: Works on desktop and mobile

## Setup

### 1. Supabase Configuration

The app is already configured with your Supabase project:
- **URL**: `https://muezostpngeknqqvbtgn.supabase.co`
- **Anon Key**: Already included in the code

### 2. Database Setup (Optional)

For persistent message storage, run this SQL in your Supabase SQL editor:

```sql
-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Messages policies
CREATE POLICY "Users can view their own messages" ON messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can insert their own messages" ON messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- Profiles policies
CREATE POLICY "Users can view all profiles" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Create function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      display_name = EXCLUDED.display_name,
      avatar_url = EXCLUDED.avatar_url,
      updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user registration
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create storage bucket for avatars
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true);

-- Storage policies for avatars
CREATE POLICY "Avatar images are publicly accessible" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload their own avatar" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update their own avatar" ON storage.objects
  FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own avatar" ON storage.objects
  FOR DELETE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
```

### 3. Run the Application

1. Open `index.html` in your web browser
2. Create an account or sign in
3. Start chatting!

## File Structure

```
LPChat/
├── index.html          # Login page
├── chat.html           # Main chat interface
├── settings.html       # Settings page
├── styles.css          # Shared styles and animations
├── translations.js     # English/Albanian translations
├── supabaseClient.js   # Supabase client configuration
├── login.js           # Login page logic
├── chat.js            # Chat functionality
├── settings.js        # Settings page logic
└── README.md          # This file
```

## Features in Detail

### Authentication
- Email/password sign up and sign in
- Session persistence
- Automatic redirect to chat on successful login

### Chat Interface
- WhatsApp-style layout with sidebar and chat area
- Contact list with online status
- Real-time presence using Supabase Realtime
- Message composer with send button and Enter key support
- Smooth animations for message appearance

### Language Support
- Toggle between English (EN) and Albanian (SQ)
- Persistent language selection
- All UI elements translated

### Settings
- Update display name
- View account information
- Sign out functionality

## Customization

### Adding New Languages
1. Add new language object to `translations.js`
2. Add language button to HTML pages
3. Update `setLanguage()` function

### Styling
- Modify CSS variables in `:root` for color scheme
- Update animations in `@keyframes` sections
- Adjust layout in `.layout-whatsapp` classes

### Functionality
- Extend `chat.js` for message persistence
- Add file sharing capabilities
- Implement group chats
- Add message reactions

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

## License

This project is open source and available under the MIT License.
