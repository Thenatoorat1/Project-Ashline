# Turns ChatGPT ground textures into seamless JPG tiles and cuts the puddle decal sheet.
# Usage: powershell -File tools\make_tiles.ps1 <srcDir> <assetsDir> [tileSize]
#  <srcDir> holds dirt/asphalt/gravel/grass/ash.png (square) and puddles.png (2x2 grid on #FF00FF)
param([string]$src, [string]$out, [int]$size = 768)
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Tiler {
  static int[] Read(Bitmap b){var d=b.LockBits(new Rectangle(0,0,b.Width,b.Height),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
    var p=new int[b.Width*b.Height];Marshal.Copy(d.Scan0,p,0,p.Length);b.UnlockBits(d);return p;}
  static Bitmap Write(int[] p,int w,int h){var b=new Bitmap(w,h,PixelFormat.Format32bppArgb);
    var d=b.LockBits(new Rectangle(0,0,w,h),ImageLockMode.WriteOnly,PixelFormat.Format32bppArgb);Marshal.Copy(p,0,d.Scan0,p.Length);b.UnlockBits(d);return b;}
  // Seamless: blend the image with its half-offset copy. The weight is 1 in the middle and falls to 0 near the
  // edges, so the edges come from the offset copy (whose edges are continuous across the wrap) and its own
  // seam cross is hidden under the untouched centre. A noisy weight keeps the blend from forming a visible square.
  public static Bitmap Seamless(Bitmap b){int w=b.Width,h=b.Height;var p=Read(b);var o=new int[p.Length];var rnd=new Random(7);
    var nz=new double[(w/16+2)*(h/16+2)];for(int i=0;i<nz.Length;i++)nz[i]=rnd.NextDouble();int nw=w/16+2;
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
      double fx=Math.Min(x,w-1-x)/(double)(w/2), fy=Math.Min(y,h-1-y)/(double)(h/2);
      double gx=x/16.0, gy=y/16.0; int ix=(int)gx, iy=(int)gy; double tx=gx-ix, ty=gy-iy;
      double n=(nz[iy*nw+ix]*(1-tx)+nz[iy*nw+ix+1]*tx)*(1-ty)+(nz[(iy+1)*nw+ix]*(1-tx)+nz[(iy+1)*nw+ix+1]*tx)*ty;
      double m=Math.Min(fx,fy)+ (n-0.5)*0.35;
      double t=Math.Max(0,Math.Min(1,(m-0.18)/0.30)); t=t*t*(3-2*t);
      int a=p[y*w+x], c=p[((y+h/2)%h)*w+(x+w/2)%w];
      int r=(int)(((a>>16)&255)*t+((c>>16)&255)*(1-t)), g=(int)(((a>>8)&255)*t+((c>>8)&255)*(1-t)), bl=(int)((a&255)*t+(c&255)*(1-t));
      o[y*w+x]=(255<<24)|(r<<16)|(g<<8)|bl;}
    return Write(o,w,h);}
  // Key magenta to alpha (same rule as cut_walk.ps1) and despill
  public static Bitmap Key(Bitmap b){var p=Read(b);
    for(int i=0;i<p.Length;i++){int c=p[i];int R=(c>>16)&255,G=(c>>8)&255,B=c&255;int mag=Math.Min(R,B)-G;int a=255;
      if(mag>90&&Math.Abs(R-B)<90)a=0;else if(mag>40)a=(int)(255*(1-(mag-40)/50.0));
      if(mag>0){R-=mag;B-=mag;if(R<0)R=0;if(B<0)B=0;}
      p[i]=(a<<24)|(R<<16)|(G<<8)|B;}
    return Write(p,b.Width,b.Height);}
}
"@
function Save-Jpg($bmp, $path, $q) {
  $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? { $_.MimeType -eq 'image/jpeg' }
  $ep = New-Object System.Drawing.Imaging.EncoderParameters 1
  $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]$q)
  $bmp.Save($path, $enc, $ep)
}
function Resize($bmp, $w, $h) {
  $r = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($r); $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($bmp, 0, 0, $w, $h); $g.Dispose(); return $r
}
foreach ($n in 'dirt','asphalt','gravel','grass','ash') {
  $b = New-Object System.Drawing.Bitmap (Join-Path $src "$n.png")
  $s = [Tiler]::Seamless($b); $b.Dispose()
  $r = Resize $s $size $size; $s.Dispose()
  Save-Jpg $r (Join-Path $out "tex_$n.jpg") 90; $r.Dispose()
  "tex_$n.jpg"
}
# puddles: 2x2 grid -> 4 trimmed PNG decals
$b = New-Object System.Drawing.Bitmap (Join-Path $src "puddles.png"); $k = [Tiler]::Key($b); $cw = [int]($b.Width/2); $ch = [int]($b.Height/2); $b.Dispose()
for ($i=0; $i -lt 4; $i++) {
  $x0 = ($i%2)*$cw; $y0 = [math]::Floor($i/2)*$ch
  $minx=$cw; $miny=$ch; $maxx=0; $maxy=0
  for ($y=0; $y -lt $ch; $y+=2) { for ($x=0; $x -lt $cw; $x+=2) { if ($k.GetPixel($x0+$x,$y0+$y).A -gt 128) { if($x -lt $minx){$minx=$x}; if($x -gt $maxx){$maxx=$x}; if($y -lt $miny){$miny=$y}; if($y -gt $maxy){$maxy=$y} } } }
  $rect = New-Object System.Drawing.Rectangle ($x0+$minx), ($y0+$miny), ($maxx-$minx+2), ($maxy-$miny+2)
  $c = $k.Clone($rect, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $sc = 320.0 / [math]::Max($c.Width, $c.Height)
  $r = Resize $c ([int]($c.Width*$sc)) ([int]($c.Height*$sc)); $c.Dispose()
  $r.Save((Join-Path $out "puddle_$i.png"), [System.Drawing.Imaging.ImageFormat]::Png); $r.Dispose()
  "puddle_$i.png"
}
$k.Dispose()
