#!/usr/bin/env python3
"""build_amxd.py — writes device/ChordLane.amxd (an Audio Effect that passes audio through
and draws the chord chart with device/chordlane.js).  Run from the repository root."""
import json,struct,os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','device','ChordLane.amxd')
W,H=1240,169
def box(id,cls,rect,**kw):
    b={"id":id,"maxclass":cls,"patching_rect":rect}; b.update(kw); return {"box":b}
WX,WY,WW,WH=152,232,950,370
sub={"fileversion":1,"appversion":{"major":8,"minor":6,"revision":5,"architecture":"x64","modernui":1},
 "classnamespace":"box","rect":[WX,WY,WW,WH],"bglocked":1,"openinpresentation":1,"default_fontsize":12.0,
 "default_fontface":0,"default_fontname":"Arial","gridonopen":0,"gridsize":[15.0,15.0],"gridsnaponopen":0,
 "objectsnaponopen":1,"statusbarvisible":0,"toolbarvisible":0,"lefttoolbarpinned":0,"toptoolbarpinned":0,
 "righttoolbarpinned":0,"bottomtoolbarpinned":0,"toolbars_unpinned_last_save":0,"tallnewobj":0,
 "boxanimatetime":200,"enablehscroll":0,"enablevscroll":0,"devicewidth":0.0,"description":"","digest":"",
 "tags":"","style":"","subpatcher_template":"","assistshowspatchername":0,"title":"Chords",
 "boxes":[
  box("obj-1","inlet",[20,-200,30,30],numinlets=0,numoutlets=1,outlettype=[""],comment=""),
  box("obj-2","message",[20,-160,330,22],text="window flags float, window flags nozoom, window exec",numinlets=2,numoutlets=1,outlettype=[""]),
  box("obj-3","newobj",[20,-130,70,22],text="thispatcher",numinlets=1,numoutlets=2,outlettype=["",""],save=["#N","thispatcher",";","#Q","end",";"]),
  box("obj-4","newobj",[20,-100,60,22],text="metro 20",numinlets=2,numoutlets=1,outlettype=["bang"]),
  box("obj-5","jsui",[0,0,WW,WH],filename="chordlane.js",jsarguments=["win"],numinlets=1,numoutlets=1,outlettype=[""],
      presentation=1,presentation_rect=[0,0,WW,WH],border=0,parameter_enable=0),
  box("obj-6","newobj",[120,-200,50,22],text="t b b",numinlets=1,numoutlets=2,outlettype=["bang","bang"]),
  box("obj-7","message",[120,-130,20,22],text="1",numinlets=2,numoutlets=1,outlettype=[""]),
 ],
 "lines":[{"patchline":{"source":["obj-1",0],"destination":["obj-6",0]}},
          {"patchline":{"source":["obj-6",1],"destination":["obj-2",0]}},
          {"patchline":{"source":["obj-2",0],"destination":["obj-3",0]}},
          {"patchline":{"source":["obj-6",0],"destination":["obj-7",0]}},
          {"patchline":{"source":["obj-7",0],"destination":["obj-4",0]}},
          {"patchline":{"source":["obj-4",0],"destination":["obj-5",0]}}]}
boxes=[
 box("obj-1","newobj",[30,30,60,22],text="plugin~",numinlets=2,numoutlets=2,outlettype=["signal","signal"]),
 box("obj-2","newobj",[30,420,60,22],text="plugout~",numinlets=2,numoutlets=2,outlettype=["signal","signal"]),
 box("obj-3","newobj",[200,30,90,22],text="live.thisdevice",numinlets=1,numoutlets=3,outlettype=["bang","int","int"]),
 box("obj-4","newobj",[200,62,60,22],text="t b b b",numinlets=1,numoutlets=3,outlettype=["bang","bang","bang"]),
 box("obj-5","message",[300,94,32,22],text="init",numinlets=2,numoutlets=1,outlettype=[""]),
 box("obj-6","message",[200,94,20,22],text="1",numinlets=2,numoutlets=1,outlettype=[""]),
 box("obj-7","newobj",[200,126,60,22],text="metro 20",numinlets=2,numoutlets=1,outlettype=["bang"]),
 box("obj-8","jsui",[200,170,W,H],filename="chordlane.js",numinlets=1,numoutlets=1,outlettype=[""],
     presentation=1,presentation_rect=[0,0,W,H],border=0,parameter_enable=0),
 box("obj-9","newobj",[600,62,70,22],text="delay 300",numinlets=2,numoutlets=1,outlettype=["bang"]),
 box("obj-10","message",[600,94,40,22],text="open",numinlets=2,numoutlets=1,outlettype=[""]),
 box("obj-11","newobj",[600,126,60,22],text="pcontrol",numinlets=1,numoutlets=1,outlettype=[""]),
 box("obj-12","newobj",[600,170,100,22],text="p ChordWindow",numinlets=1,numoutlets=0,outlettype=[],patcher=sub),
]
lines=[(("obj-1",0),("obj-2",0)),(("obj-1",1),("obj-2",1)),(("obj-3",0),("obj-4",0)),(("obj-4",2),("obj-5",0)),
       (("obj-4",1),("obj-6",0)),(("obj-5",0),("obj-8",0)),(("obj-6",0),("obj-7",0)),(("obj-7",0),("obj-8",0)),
       (("obj-9",0),("obj-10",0)),(("obj-10",0),("obj-11",0)),(("obj-11",0),("obj-12",0)),
       (("obj-4",0),("obj-12",0)),(("obj-8",0),("obj-11",0))]
pat={"patcher":{"fileversion":1,"appversion":{"major":8,"minor":6,"revision":5,"architecture":"x64","modernui":1},
 "classnamespace":"box","rect":[80,80,1500,650],"bglocked":0,"openinpresentation":1,"default_fontsize":10.0,
 "default_fontface":0,"default_fontname":"Arial Bold","gridonopen":1,"gridsize":[8.0,8.0],"gridsnaponopen":1,
 "objectsnaponopen":1,"statusbarvisible":2,"toolbarvisible":1,"boxanimatetime":200,"enablehscroll":1,
 "enablevscroll":1,"devicewidth":float(W),"description":"","digest":"","tags":"","style":"","subpatcher_template":"",
 "boxes":boxes,
 "lines":[{"patchline":{"source":[a[0],a[1]],"destination":[b[0],b[1]]}} for a,b in lines],
 "dependency_cache":[{"name":"chordlane.js","bootpath":".","type":"TEXT","implicit":1}],
 "latency":0,"is_mpe":0,"minimum_live_version":"","minimum_max_version":"","platform_compatibility":0,"autosave":0}}
j=json.dumps(pat,indent=1,ensure_ascii=False).encode('utf-8')+b'\n\x00'
amxd=b'ampf'+struct.pack('<I',4)+b'aaaa'+b'meta'+struct.pack('<I',4)+b'\x00\x00\x00\x00'+b'ptch'+struct.pack('<I',len(j))+j
open(OUT,'wb').write(amxd)
print(os.path.normpath(OUT), len(amxd), "bytes")
