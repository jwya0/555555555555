import RoomObject from "@/components/RoomObject";
import RoomPhilosophy from "@/components/RoomPhilosophy";
import RoomCraft from "@/components/RoomCraft";
import Collection from "@/components/Collection";
import RoomSpecs from "@/components/RoomSpecs";
import RoomEnquiry from "@/components/RoomEnquiry";

export default function Page() {
  return (
    <>
      <RoomObject />
      <RoomPhilosophy />
      <RoomCraft />
      <Collection />
      <RoomSpecs />
      <RoomEnquiry />
    </>
  );
}
