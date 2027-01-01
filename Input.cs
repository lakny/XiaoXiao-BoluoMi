using System;
using System.Runtime.InteropServices;
using System.Threading;
using System.Text;
class Input {
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    static bool Down(int key) {return (GetAsyncKeyState(key) & 0x8000) != 0;}
    [StructLayout(LayoutKind.Sequential)] struct Point {public int x,y;}
    [StructLayout(LayoutKind.Sequential)] struct Bounds {public int left,top,right,bottom;}
    [DllImport("user32")] static extern bool GetCursorPos(out Point pt);
    [DllImport("user32")] static extern bool GetWindowRect(IntPtr hwnd,out Bounds rect);
    [DllImport("user32")] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int cx,int cy,uint flags);
    static volatile bool dragRequested, unusedLower;
    [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w,StringBuilder name,int length);
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr w,out uint pid);
    static bool ContextHost(IntPtr w){
        var name=new StringBuilder(100);GetClassName(w,name,name.Capacity);
        string c=name.ToString();return c.StartsWith("Chrome_WidgetWin_")||c=="MozillaWindowClass"||c=="CabinetWClass"||c=="ExploreWClass";
    }
    delegate IntPtr MouseProc(int code,IntPtr message,IntPtr data);
    static readonly MouseProc wheelProc=ReadWheel;
    static int pendingWheel;
    [StructLayout(LayoutKind.Sequential)] struct Message {
        public IntPtr window;public uint id;public UIntPtr wParam;public IntPtr lParam;
        public uint time;public Point point;public uint reserved;
    }
    [DllImport("user32",EntryPoint="SetWindowsHookExW",SetLastError=true)]
    static extern IntPtr SetMouseHook(int type,MouseProc proc,IntPtr module,uint threadId);
    [DllImport("user32")] static extern IntPtr CallNextHookEx(IntPtr hook,int code,IntPtr message,IntPtr data);
    [DllImport("user32",EntryPoint="GetMessageW")] static extern int GetMessage(out Message msg,IntPtr window,uint min,uint max);
    [DllImport("user32")] static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("kernel32",CharSet=CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
    static IntPtr ReadWheel(int code,IntPtr message,IntPtr data){
        if(code>=0 && message.ToInt64()==0x020A)
            Interlocked.Add(ref pendingWheel,(short)(Marshal.ReadInt32(data,8)>>16));
        return CallNextHookEx(IntPtr.Zero,code,message,data);
    }
    static void WheelLoop(){
        IntPtr hook=SetMouseHook(14,wheelProc,GetModuleHandle(null),0);
        if(hook==IntPtr.Zero)return;
        try{Message msg;while(GetMessage(out msg,IntPtr.Zero,0,0)>0){}}
        finally{UnhookWindowsHookEx(hook);}
    }
    static void Main(string[] args) {
        PetLayer.Init();
        var wheelThread=new Thread(WheelLoop);wheelThread.IsBackground=true;wheelThread.Start();
        IntPtr pet=new IntPtr(long.Parse(args[0]));
        var commands=new Thread(delegate(){string line;while((line=Console.ReadLine())!=null){dragRequested=line=="drag";}});
        commands.IsBackground=true;commands.Start();
        bool dragging=false;
        Point anchor=new Point(),last=new Point();Bounds origin=new Bounds();
        var timer=System.Diagnostics.Stopwatch.StartNew();
        long nextSample=0, heartbeat=0;int state=0,lastState=-1;
        string previousKeys="";
        var keys=new System.Collections.Generic.List<int>(16);
        int previous = -1;
        IntPtr foreground = IntPtr.Zero;string previousClip="";
        bool[] held = new bool[223];
        while (true) {
            int mask = (Down(1)?4:0) | (Down(2)?8:0);
            if(dragRequested&&Down(1)){
                Point cursor;
                if(GetCursorPos(out cursor)){
                    if(!dragging){anchor=last=cursor;dragging=GetWindowRect(pet,out origin);}
                    else if(cursor.x!=last.x||cursor.y!=last.y){
                        if(Math.Abs(cursor.x-anchor.x)+Math.Abs(cursor.y-anchor.y)>3||last.x!=anchor.x||last.y!=anchor.y){
                            SetWindowPos(pet,IntPtr.Zero,origin.left+cursor.x-anchor.x,origin.top+cursor.y-anchor.y,0,0,0x215);
                            last=cursor;
                        }
                    }
                }
            }else{dragging=false;dragRequested=false;}
            keys.Clear();
            if(Down(4))mask|=16;
            int presses = 0;
            for (int k=8;k<=222;k++) {
                bool down = Down(k);
                bool printable = k==32 || (k>=48 && k<=57) || (k>=65 && k<=90) || (k>=96 && k<=111) || (k>=186 && k<=192) || (k>=219 && k<=222);
                if (down && !held[k] && printable) presses++;
                held[k] = down;
                if (!down || (k>=16&&k<=18)) continue;
                keys.Add(k);
                bool right = (k>=72 && k<=80) || k==89 || k==85 || k==78 || k==77 || k>=96;
                mask |= right ? 2 : 1;
            }
            IntPtr current = GetForegroundWindow();
            bool changed = current != foreground;
            if(changed||timer.ElapsedMilliseconds>=nextSample){
                state=PetLayer.Sample(pet); nextSample=timer.ElapsedMilliseconds+75;
            }
            int reported=state;
            string snapshot=String.Join(",",keys);
            string clip="";
            int wheel=Interlocked.Exchange(ref pendingWheel,0);
            if (wheel!=0 || clip!=previousClip || snapshot!=previousKeys || mask!=previous || presses>0 || changed || reported!=lastState || timer.ElapsedMilliseconds>=heartbeat) {
                Console.WriteLine("{0} {1} {2} {3} {4} {5} {6}",mask,presses,changed?1:0,reported,snapshot,clip,wheel);
                previousClip=clip;previousKeys=snapshot;lastState=reported;heartbeat=timer.ElapsedMilliseconds+750;previous=mask;foreground=current;
            }
            Thread.Sleep(12);
        }
    }
}
public class PetLayer {
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int L,T,R,B;}
 [StructLayout(LayoutKind.Sequential)] struct Monitor {public int size; public Rect bounds,work; public uint flags;}
 [StructLayout(LayoutKind.Sequential)] struct Gui {public int size,flags; public IntPtr active,focus,capture,menu,move,caret; public Rect rect;}
 [DllImport("user32")] static extern bool GetGUIThreadInfo(uint id,ref Gui info);
 [DllImport("user32")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder name,int len);
 [DllImport("user32")] static extern bool GetWindowRect(IntPtr h,out Rect r);
 [DllImport("user32")] static extern IntPtr MonitorFromWindow(IntPtr h,int flags);
 [DllImport("user32",CharSet=CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr h,ref Monitor info);
 [DllImport("user32")] static extern bool IsZoomed(IntPtr h);
 [DllImport("user32")] static extern int GetWindowLongW(IntPtr h,int index);
 [DllImport("user32")] static extern short GetAsyncKeyState(int key);
 [DllImport("user32")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);
 [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int attr,out Rect r,int size);
 [DllImport("user32",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent,IntPtr after,string cls,string title);
 [DllImport("user32")] static extern bool IsWindowVisible(IntPtr w);
 [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr w,out uint pid);
 [DllImport("dwmapi.dll",EntryPoint="DwmGetWindowAttribute")] static extern int GetCloaked(IntPtr w,int attr,out int result,int size);
 static readonly string[] flyouts={"TopLevelWindowForOverflowXamlIsland","NotifyIconOverflowWindow","ControlCenterWindow","Xaml_WindowedPopupClass","#32768","tooltips_class32"};
 delegate bool EnumProc(IntPtr hwnd,IntPtr unused);
 [DllImport("user32")] static extern bool EnumWindows(EnumProc callback,IntPtr data);
 [DllImport("user32")] static extern bool SetWindowPos(IntPtr w,IntPtr after,int x,int y,int width,int height,uint flags);
 const uint orderOnly=0x213; // Keep position, size, focus and owner order.
 static bool yielded;
 static void OrderPet(IntPtr pet){
  if(!IsWindowVisible(pet))return;
  Rect cat;if(!GetWindowRect(pet,out cat))return;
  IntPtr foreground=GetForegroundWindow(),under=IntPtr.Zero;
  bool belowPet=false,found=false;
  EnumWindows(delegate(IntPtr w,IntPtr unused){
   if(w==pet){belowPet=true;return true;}
   if(!IsWindowVisible(w))return true;
   Rect r;if(!GetWindowRect(w,out r)||r.L>=cat.R||r.R<=cat.L||r.T>=cat.B||r.B<=cat.T)return true;
   var name=new StringBuilder(128);GetClassName(w,name,name.Capacity);
   string cls=name.ToString();
   bool popup=Array.IndexOf(flyouts,cls)>=0||cls=="MozillaDropShadowWindowClass"||cls=="MozillaDropShadowWindowClass2"||cls=="Microsoft.UI.Content.PopupWindowSiteBridge";
   if(!popup&&cls.StartsWith("Chrome_WidgetWin_")){
    int style=GetWindowLongW(w,-16),ex=GetWindowLongW(w,-20);
    popup=(style&unchecked((int)0x80000000))!=0&&(style&0xc00000)==0&&(ex&0x08000080)!=0;
   }
   if(!popup)return w!=foreground;
   int hidden;if(GetCloaked(w,14,out hidden,4)==0&&hidden!=0)return true;
   found=true;if(belowPet)under=w;
   return true;
  },IntPtr.Zero);
  if(under!=IntPtr.Zero){
   if((GetWindowLongW(under,-20)&8)==0&&(GetWindowLongW(pet,-20)&8)!=0)
    SetWindowPos(pet,new IntPtr(-2),0,0,0,0,orderOnly);
   SetWindowPos(pet,under,0,0,0,0,orderOnly);
   yielded=true;
  }else if(yielded&&!found){
   SetWindowPos(pet,new IntPtr(-1),0,0,0,0,orderOnly);yielded=false;
  }
 }
 static bool Down(int k){return GetAsyncKeyState(k)<0;}
 static int Covered(IntPtr pet) {
  Gui g=new Gui();g.size=Marshal.SizeOf(g);
  
  IntPtr w=GetForegroundWindow();if(w==IntPtr.Zero||w==pet)return 0;
  StringBuilder n=new StringBuilder(160);GetClassName(w,n,n.Capacity);string c=n.ToString();
  if(c=="#32768")return 1;
  if(c.IndexOf("snipping",StringComparison.OrdinalIgnoreCase)>=0)return 2;
  if(c=="Progman"||c=="WorkerW"||c=="Shell_TrayWnd"||c=="Shell_SecondaryTrayWnd")return 0;
  IntPtr m=MonitorFromWindow(w,2);if(m!=MonitorFromWindow(pet,2))return 0;

  Monitor info=new Monitor();info.size=Marshal.SizeOf(info);Rect r;
  if(!GetWindowRect(w,out r)||!GetMonitorInfo(m,ref info))return 0;
  Rect frame;if(DwmGetWindowAttribute(w,9,out frame,16)==0)r=frame;
  if(IsZoomed(w))return 0;
  if((GetWindowLongW(w,-16)&0xc00000)==0xc00000)return 0;
  Rect bounds=info.bounds;if(r.L>bounds.L+1||r.T>bounds.T+1||r.R<bounds.R-1||r.B<bounds.B-1)return 0;
  uint pid;GetWindowThreadProcessId(w,out pid);
  try{using(var proc=System.Diagnostics.Process.GetProcessById((int)pid)){
   string app=proc.ProcessName.ToLowerInvariant();
   if(app=="jianyingpro"||app=="capcut"||app=="wechat"||app=="weixin"||app=="qq"||app=="tim")return 0;
  }}catch(ArgumentException){}catch(System.InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}

  Rect b=info.bounds;return r.L<=b.L+1&&r.T<=b.T+1&&r.R>=b.R-1&&r.B>=b.B-1?2:0;
 }

 static long captureUntil;
 static readonly System.Diagnostics.Stopwatch timer=System.Diagnostics.Stopwatch.StartNew();
 public static int Sample(IntPtr pet){
  if(Down(44)||((Down(91)||Down(92))&&Down(16)&&Down(83)))captureUntil=timer.ElapsedMilliseconds+900;
  int layer=timer.ElapsedMilliseconds<captureUntil?2:Covered(pet);
  OrderPet(pet);return layer;
 }
 public static void Init(){try{SetThreadDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}}
}
