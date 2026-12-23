import React from "react";
import { Composition } from "remotion";
import { PisaShort, PISA_FRAMES } from "./videos/pisa/Pisa";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { DumontShort, DUMONT_FRAMES } from "./videos/dumont3d/Dumont";
import { GorduraShort, GORDURA_FRAMES } from "./videos/gordura/Gordura";
import { HistoriaProduto } from "./motor/Motor";
import { ProvaDumont, PROVA_FRAMES } from "./videos/prova/Prova";
import { EstudoV8, ESTUDO_FRAMES } from "./videos/estudov8/Estudo";
import { PROPS_PADRAO } from "./motor/padrao";
// Cada desenho novo: copie templates/pisa/ (2D) ou templates/dumont3d/ (3D) para src/videos/<nome>/, renomeie e registre aqui.
export const Root: React.FC = () => (
  <>
    <Composition id="PisaShort" component={PisaShort} durationInFrames={PISA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Dumont3D" component={DumontShort} durationInFrames={DUMONT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="GorduraShort" component={GorduraShort} durationInFrames={GORDURA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ProvaDumont" component={ProvaDumont} durationInFrames={PROVA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="EstudoV8" component={EstudoV8} durationInFrames={ESTUDO_FRAMES} fps={30} width={1080} height={1920} />
    {/* Motor generico: produto escolhido por numero nos .bat, props geradas pelo motor/preparar.py */}
    <Composition id="HistoriaProduto" component={HistoriaProduto} durationInFrames={PROPS_PADRAO.totalFrames}
      fps={30} width={1080} height={1920} defaultProps={PROPS_PADRAO}
      calculateMetadata={({ props }) => ({ durationInFrames: props.totalFrames })} />
  </>
);
