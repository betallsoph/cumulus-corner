package queue

import "fmt"

// Every text that staff read on the board.

func textMaybePrinted(number, copies int) string {
	if copies == 1 {
		return "Không chắc tờ này đã in ra chưa. Coi khay giấy ra: chưa có thì bấm thử lại, có rồi thì hủy lệnh này."
	}
	return fmt.Sprintf("Không chắc tờ %d trong %d tờ đã in ra chưa. Coi khay giấy ra: chưa có thì bấm thử lại, "+
		"có rồi thì in lại số tờ còn thiếu rồi hủy lệnh này.", number, copies)
}

const textRefused = "Máy Mac không nhận lệnh in này nên chưa có tờ nào ra thêm. Kiểm máy in trong Cài đặt hệ thống rồi bấm thử lại."

const textNotDelivered = "Gửi hình qua máy in mấy lần không được, chưa có tờ nào ra thêm. Kiểm máy in rồi bấm thử lại."

const textPictureMissing = "Mất tệp hình của lệnh này nên không in được. Hủy lệnh này."
